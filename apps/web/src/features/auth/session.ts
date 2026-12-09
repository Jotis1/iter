// The real check of every internal page (design.md of bootstrap-platform, decision 5): `proxy.ts` only looks for the
// cookie; this reads the session from the database and the access list from the environment.
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { env } from "@/lib/env";
import { sessionVerdict } from "./access";
import { auth } from "./auth";
import { signInPath } from "./next-path";
import { SIGN_IN_ERRORS } from "./sign-in-errors";

/** The session of the request, read once per render however many components ask. */
const currentSession = cache(async () => {
	// Headers first: reading them marks the page as dynamic, so the build never prerenders it and needs no secrets
	const requestHeaders = await headers();
	return auth().api.getSession({ headers: requestHeaders });
});

/**
 * The session of a page that needs an account, or a redirect: without one, to the sign-in page coming back to `path`;
 * with one whose address is no longer on the list, the session is closed on the server and the notice shown.
 */
export async function requireSession(path: string) {
	const session = await currentSession();
	const verdict = sessionVerdict(session?.user.email, env().ITER_ALLOWED_EMAILS);
	if (verdict === "sign-in" || !session) redirect(signInPath(path));
	if (verdict === "not-allowed") {
		await auth().api.revokeSession({ headers: await headers(), body: { token: session.session.token } });
		redirect(`/sign-in?error=${SIGN_IN_ERRORS.notAllowed}`);
	}
	return session;
}

/** The session when there is one and its address may enter, for public pages that change with it. */
export async function optionalSession() {
	const session = await currentSession();
	return session && sessionVerdict(session.user.email, env().ITER_ALLOWED_EMAILS) === "ok" ? session : null;
}
