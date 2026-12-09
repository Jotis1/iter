// better-auth with Google, Prisma and a rate limit kept in Postgres (design.md of bootstrap-platform, decision 5).
// Created the first time it is needed, so `next build` needs neither secrets nor a database.
import { APIError, betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { isAllowed } from "./access";
import { SIGN_IN_ERRORS } from "./sign-in-errors";

const DAY_SEC = 60 * 60 * 24;

/** What the sign-in page allows per IP: five tries a minute, the «Espera un minuto» of its notice (SEC-017). */
export const SIGN_IN_RATE_LIMIT = { window: 60, max: 5 };

export interface AuthOptions {
	baseURL: string;
	secret: string;
	clientId: string;
	clientSecret: string;
	/** `ITER_ALLOWED_EMAILS`, lower-cased; empty opens Iter to any Google account. */
	allowedEmails: readonly string[];
	/** better-auth's database: Prisma in the app, the memory adapter in the tests. */
	database: Parameters<typeof betterAuth>[0]["database"];
}

export function createAuth(o: AuthOptions) {
	return betterAuth({
		baseURL: o.baseURL,
		secret: o.secret,
		database: o.database,
		socialProviders: {
			google: {
				clientId: o.clientId,
				clientSecret: o.clientSecret,
				// Runs on every sign-in, before anything is written: an address off the list gets neither user nor session
				mapProfileToUser: (profile) => {
					const verified = profile.email_verified === true || o.allowedEmails.length === 0;
					if (!verified || !isAllowed(profile.email, o.allowedEmails))
						throw new APIError("FORBIDDEN", { message: SIGN_IN_ERRORS.notAllowed });
					return {};
				},
			},
		},
		// 30 days, renewed once a day while in use (specs/user-accounts, «Sesión»)
		session: { expiresIn: 30 * DAY_SEC, updateAge: DAY_SEC },
		// In Postgres: in memory each Vercel instance would keep its own count
		rateLimit: {
			enabled: true,
			storage: "database",
			modelName: "rateLimit",
			customRules: { "/sign-in/*": SIGN_IN_RATE_LIMIT },
		},
		// `HttpOnly` and `SameSite=Lax` are better-auth's defaults; `Secure` follows an https base URL, as in production
		advanced: { useSecureCookies: o.baseURL.startsWith("https://") },
		// Cookies set by Server Actions reach the browser
		plugins: [nextCookies()],
	});
}

export type Auth = ReturnType<typeof createAuth>;

/**
 * The handler of `/api/auth/*`. When the access list refuses an account, better-auth answers the callback with a bare
 * JSON 403; in a browser that is a dead end, so it becomes a trip back to the sign-in page with its notice.
 */
export async function handleAuth(a: Auth, request: Request): Promise<Response> {
	const res = await a.handler(request);
	if (res.status !== 403 || !new URL(request.url).pathname.includes("/callback/")) return res;
	if (!(await res.clone().text()).includes(SIGN_IN_ERRORS.notAllowed)) return res;
	const headers = new Headers({ location: `/sign-in?error=${SIGN_IN_ERRORS.notAllowed}` });
	for (const c of res.headers.getSetCookie()) headers.append("set-cookie", c);
	return new Response(null, { status: 302, headers });
}

let instance: Auth | undefined;

/** better-auth of the app, created on first use. */
export function auth(): Auth {
	if (!instance) {
		const e = env();
		instance = createAuth({
			baseURL: e.BETTER_AUTH_URL,
			secret: e.BETTER_AUTH_SECRET,
			clientId: e.GOOGLE_CLIENT_ID,
			clientSecret: e.GOOGLE_CLIENT_SECRET,
			allowedEmails: e.ITER_ALLOWED_EMAILS,
			database: prismaAdapter(db(), { provider: "postgresql" }),
		});
	}
	return instance;
}
