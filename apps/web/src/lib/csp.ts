// The Content Security Policy of every page (SEC-012): scripts only with this request's nonce, no `unsafe-inline` or
// `unsafe-eval` in `script-src` (except `unsafe-eval` in development, which React needs there), and no framing.

/** Where Google serves the profile photos shown in the account menu. */
const GOOGLE_PHOTOS = "https://lh3.googleusercontent.com";

/** The policy for a response whose scripts carry `nonce`. */
export function contentSecurityPolicy(nonce: string, dev = process.env.NODE_ENV === "development"): string {
	const directives = [
		"default-src 'self'",
		// `strict-dynamic`: what a nonced script loads is trusted; nothing else runs
		`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
		// Inline styles stay: the components set some `style` attributes, and SEC-012 only closes scripts
		"style-src 'self' 'unsafe-inline'",
		`img-src 'self' data: blob: ${GOOGLE_PHOTOS}`,
		"font-src 'self'",
		"connect-src 'self'",
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	];
	if (!dev) directives.push("upgrade-insecure-requests");
	return directives.join("; ");
}

/** A fresh nonce: 128 random bits in base64. */
export function newNonce(): string {
	return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}
