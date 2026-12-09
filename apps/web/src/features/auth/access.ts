// The access list (design.md of bootstrap-platform, decision 5): checked when Google answers, before any row is
// written, and again on every internal page, so removing an address closes the door without waiting for the session.

/**
 * Whether `email` may use Iter. An empty list opens Iter to any Google account; otherwise the address must be on it,
 * compared in lower case (`list` already comes lower-cased from `env()`).
 */
export function isAllowed(email: string | null | undefined, list: readonly string[]): boolean {
	if (list.length === 0) return true;
	return Boolean(email) && list.includes(String(email).trim().toLowerCase());
}

/** What an internal page does with the session it finds. */
export type SessionVerdict = "ok" | "sign-in" | "not-allowed";

/** No session goes to the sign-in page; a session whose address left the list, to the notice that Iter is closed. */
export function sessionVerdict(email: string | null | undefined, list: readonly string[]): SessionVerdict {
	if (email === undefined) return "sign-in";
	return isAllowed(email, list) ? "ok" : "not-allowed";
}
