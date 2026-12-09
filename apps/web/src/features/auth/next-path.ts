// Where to go after signing in. Only paths of Iter are accepted: anything else would make the sign-in page an open
// redirect (specs/user-accounts, «Vuelta a otro dominio»).

/** The page a session lands on when there is no valid `next`. */
export const HOME_PATH = "/home";

/**
 * `next` when it is a path of Iter (`/home`, `/home?x=1`), and `/home` otherwise: another origin, a scheme, `//host`
 * or `/\host` (which browsers read as `//host`) and control characters are all refused.
 */
export function safeNext(next: string | string[] | null | undefined): string {
	const value = Array.isArray(next) ? next[0] : next;
	if (!value || !/^\/(?![/\\])/.test(value)) return HOME_PATH;
	// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are exactly what is refused
	if (/[\u0000-\u001f\u007f\\]/.test(value)) return HOME_PATH;
	const base = "https://iter.invalid";
	const url = new URL(value, base);
	if (url.origin !== base) return HOME_PATH;
	return `${url.pathname}${url.search}${url.hash}`;
}

/** The sign-in page that comes back to `path` once the person is in. */
export function signInPath(path: string): string {
	const next = safeNext(path);
	return next === HOME_PATH ? "/sign-in" : `/sign-in?${new URLSearchParams({ next })}`;
}
