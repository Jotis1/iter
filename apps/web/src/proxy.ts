// Every page goes through here (design.md of bootstrap-platform, decisions 5 and 10):
// - the CSP with a nonce for this request (SEC-012), which Next puts on its own scripts;
// - the first layer of protection, which only looks for the session cookie because that is cheap. Every internal page
//   checks the session for real with `requireSession()`.
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { HOME_PATH, signInPath } from "@/features/auth/next-path";
import { contentSecurityPolicy, newNonce } from "@/lib/csp";

/** The paths that need an account. Each new internal section adds its prefix here. */
export const INTERNAL_PREFIXES = ["/home"] as const;

const isInternal = (pathname: string) =>
	INTERNAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

export function proxy(request: NextRequest) {
	const { pathname, search } = request.nextUrl;
	const signedIn = Boolean(getSessionCookie(request));
	// The landing is for people without an account; with one, it goes to their home (specs/app-shell)
	if (pathname === "/" && signedIn) return NextResponse.redirect(new URL(HOME_PATH, request.url));
	if (isInternal(pathname) && !signedIn)
		return NextResponse.redirect(new URL(signInPath(`${pathname}${search}`), request.url));

	const nonce = newNonce();
	const csp = contentSecurityPolicy(nonce);
	// Next reads the nonce from the request's CSP; the layout reads it from `x-nonce`
	const headers = new Headers(request.headers);
	headers.set("Content-Security-Policy", csp);
	headers.set("x-nonce", nonce);
	const response = NextResponse.next({ request: { headers } });
	response.headers.set("Content-Security-Policy", csp);
	return response;
}

export const config = {
	matcher: [
		{
			// Pages, not static files nor better-auth's JSON routes; prefetches carry no HTML to protect
			source: "/((?!api/|_next/static|_next/image|icon.svg|theme-init.js|robots.txt|sitemap.xml).*)",
			missing: [
				{ type: "header", key: "next-router-prefetch" },
				{ type: "header", key: "purpose", value: "prefetch" },
			],
		},
	],
};
