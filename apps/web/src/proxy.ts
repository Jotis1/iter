// First layer of protection (design.md of bootstrap-platform, decision 5): only whether there is a session cookie,
// which is cheap. Every internal page checks the session for real with `requireSession()`.
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { HOME_PATH, signInPath } from "@/features/auth/next-path";

export function proxy(request: NextRequest) {
	const { pathname, search } = request.nextUrl;
	const signedIn = Boolean(getSessionCookie(request));
	// The landing is for people without an account; with one, it goes to their home (specs/app-shell)
	if (pathname === "/")
		return signedIn ? NextResponse.redirect(new URL(HOME_PATH, request.url)) : NextResponse.next();
	if (signedIn) return NextResponse.next();
	return NextResponse.redirect(new URL(signInPath(`${pathname}${search}`), request.url));
}

// The landing and the pages that need an account. Each new internal section adds its path here.
export const config = { matcher: ["/", "/home/:path*"] };
