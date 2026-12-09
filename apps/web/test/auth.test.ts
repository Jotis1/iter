import { memoryAdapter } from "better-auth/adapters/memory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAuth, handleAuth, SIGN_IN_RATE_LIMIT } from "@/features/auth/auth";

// Google faked: its token endpoint returns an unsigned id_token, which better-auth only decodes on the callback.
const BASE = "http://localhost:3000";

function jwt(data: Record<string, unknown>): string {
	const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
	return `${b64({ alg: "none", typ: "JWT" })}.${b64(data)}.`;
}

let googleProfile: Record<string, unknown>;
const realFetch = globalThis.fetch;

beforeEach(() => {
	vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input instanceof Request ? input.url : input);
		if (url.startsWith("https://oauth2.googleapis.com/token"))
			return Response.json({
				access_token: "user-token",
				expires_in: 3599,
				token_type: "Bearer",
				scope: "openid email profile",
				id_token: jwt(googleProfile),
			});
		return realFetch(input, init);
	});
});
afterEach(() => vi.unstubAllGlobals());

function newAuth(allowedEmails: string[] = [], baseURL = BASE) {
	const data: Record<string, Record<string, unknown>[]> = {
		user: [],
		session: [],
		account: [],
		verification: [],
		rateLimit: [],
	};
	const auth = createAuth({
		baseURL,
		secret: "x".repeat(32),
		clientId: "cid",
		clientSecret: "csecret",
		allowedEmails,
		database: memoryAdapter(data),
	});
	return { auth, data };
}

const cookiesOf = (res: Response) =>
	res.headers
		.getSetCookie()
		.map((c) => c.split(";")[0])
		.join("; ");

function startSignIn(auth: ReturnType<typeof newAuth>["auth"], base = BASE, ip = "203.0.113.7") {
	return auth.handler(
		new Request(`${base}/api/auth/sign-in/social`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: base, "x-forwarded-for": ip },
			body: JSON.stringify({ provider: "google", callbackURL: "/home", errorCallbackURL: "/sign-in" }),
		}),
	);
}

/** The whole trip: ask to sign in and come back from Google with a code. */
async function signIn(
	auth: ReturnType<typeof newAuth>["auth"],
	account: { sub: string; email: string; name: string; verified?: boolean },
	base = BASE,
) {
	googleProfile = {
		sub: account.sub,
		email: account.email,
		email_verified: account.verified ?? true,
		name: account.name,
		picture: "https://lh3.example/a.png",
	};
	const start = await startSignIn(auth, base);
	const { url } = (await start.json()) as { url: string };
	const state = new URL(url).searchParams.get("state");
	return handleAuth(
		auth,
		new Request(`${base}/api/auth/callback/google?code=codigo&state=${state}`, {
			headers: { cookie: cookiesOf(start) },
		}),
	);
}

const ANA = { sub: "1001", email: "ana@ejemplo.es", name: "Ana" };

describe("signing in with Google", () => {
	it("the first time creates the account and opens a 30-day session, back at /home", async () => {
		const { auth, data } = newAuth();
		const res = await signIn(auth, ANA);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("/home");
		const session = await auth.api.getSession({ headers: new Headers({ cookie: cookiesOf(res) }) });
		expect(session?.user).toMatchObject({
			name: "Ana",
			email: "ana@ejemplo.es",
			image: "https://lh3.example/a.png",
		});
		const days = (new Date(session?.session.expiresAt ?? 0).getTime() - Date.now()) / 86_400_000;
		expect(Math.round(days)).toBe(30);
		expect(data.user).toHaveLength(1);
	});

	it("coming back with the same Google account does not create another", async () => {
		const { auth, data } = newAuth();
		await signIn(auth, ANA);
		await signIn(auth, ANA);
		expect(data.user).toHaveLength(1);
		expect(data.session).toHaveLength(2);
	});

	it("cancelling on Google goes back to the sign-in page and creates nothing", async () => {
		const { auth, data } = newAuth();
		const start = await startSignIn(auth);
		const { url } = (await start.json()) as { url: string };
		const state = new URL(url).searchParams.get("state");
		const res = await handleAuth(
			auth,
			new Request(`${BASE}/api/auth/callback/google?error=access_denied&state=${state}`, {
				headers: { cookie: cookiesOf(start) },
			}),
		);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toMatch(/^\/sign-in\?error=access_denied/);
		expect(data.user).toHaveLength(0);
		expect(data.session).toHaveLength(0);
	});

	it("a state that does not match is refused", async () => {
		const { auth } = newAuth();
		googleProfile = { sub: "1", email: "a@b.es", email_verified: true, name: "A" };
		const res = await auth.handler(
			new Request(`${BASE}/api/auth/callback/google?code=c&state=inventado`),
		);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toMatch(/error=/);
		expect(await auth.api.getSession({ headers: new Headers({ cookie: cookiesOf(res) }) })).toBeNull();
	});
});

describe("the session cookie", () => {
	it("is HttpOnly and SameSite=Lax, and Secure with an https base URL as in production", async () => {
		const { auth } = newAuth([], "https://iter.jotis.me");
		const res = await signIn(auth, ANA, "https://iter.jotis.me");
		const cookie = res.headers.getSetCookie().find((c) => c.includes("session_token=")) ?? "";
		expect(cookie).toMatch(/^__Secure-/);
		expect(cookie).toMatch(/HttpOnly/i);
		expect(cookie).toMatch(/Secure/);
		expect(cookie).toMatch(/SameSite=Lax/i);
	});

	it("a tampered cookie gives no session", async () => {
		const { auth } = newAuth();
		const res = await signIn(auth, ANA);
		const cookie = cookiesOf(res).replace(
			/(session_token=)([^;]+)/,
			(_, k, v: string) => `${k}${v.slice(0, -3)}abc`,
		);
		expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
	});

	it("signing out closes the session on the server: the old cookie no longer works", async () => {
		const { auth } = newAuth();
		const res = await signIn(auth, ANA);
		const headers = new Headers({ cookie: cookiesOf(res), origin: BASE });
		await auth.api.signOut({ headers });
		expect(await auth.api.getSession({ headers })).toBeNull();
	});
});

describe("the access list", () => {
	it("an address off the list goes back with the notice, and no user, account or session is created", async () => {
		const { auth, data } = newAuth(["jotis@ejemplo.es"]);
		const res = await signIn(auth, ANA);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("/sign-in?error=account_not_allowed");
		expect(await auth.api.getSession({ headers: new Headers({ cookie: cookiesOf(res) }) })).toBeNull();
		expect(data.user).toHaveLength(0);
		expect(data.account).toHaveLength(0);
		expect(data.session).toHaveLength(0);
	});

	it("an address on the list enters, whatever its capitals", async () => {
		const { auth } = newAuth(["ana@ejemplo.es"]);
		const res = await signIn(auth, { ...ANA, email: "Ana@Ejemplo.ES" });
		expect(res.headers.get("location")).toBe("/home");
	});

	it("with a list, an address Google has not verified does not enter", async () => {
		const { auth, data } = newAuth(["ana@ejemplo.es"]);
		const res = await signIn(auth, { ...ANA, verified: false });
		expect(res.headers.get("location")).toBe("/sign-in?error=account_not_allowed");
		expect(data.user).toHaveLength(0);
	});

	it("an empty list lets any Google account in", async () => {
		const { auth } = newAuth([]);
		const res = await signIn(auth, { sub: "2", email: "cualquiera@ejemplo.es", name: "C" });
		expect(res.headers.get("location")).toBe("/home");
	});
});

describe("the sign-in rate limit", () => {
	it("past the limit, the same IP gets a 429 and Google is not reached", async () => {
		const { auth, data } = newAuth();
		for (let i = 0; i < SIGN_IN_RATE_LIMIT.max; i++) expect((await startSignIn(auth)).status).toBe(200);
		const blocked = await startSignIn(auth);
		expect(blocked.status).toBe(429);
		expect(Number(blocked.headers.get("X-Retry-After"))).toBeGreaterThan(0);
		expect(data.rateLimit).toHaveLength(1);
	});

	it("another IP keeps its own count", async () => {
		const { auth } = newAuth();
		for (let i = 0; i <= SIGN_IN_RATE_LIMIT.max; i++) await startSignIn(auth);
		expect((await startSignIn(auth, BASE, "198.51.100.9")).status).toBe(200);
	});
});
