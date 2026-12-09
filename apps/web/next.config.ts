import type { NextConfig } from "next";

/** The headers of every response (SEC-012). The CSP with its nonce is set per request in `proxy.ts`. */
export const SECURITY_HEADERS = [
	{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
	{ key: "X-Content-Type-Options", value: "nosniff" },
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
	// Saying which framework serves the app helps nobody but an attacker
	poweredByHeader: false,
	// No source maps in production (SEC-012)
	productionBrowserSourceMaps: false,
	// Regula and the icons come from barrel files: import only what each page uses (PRF-002)
	experimental: { optimizePackageImports: ["@jotis-me/react", "@jotis-me/assets", "@untitledui/icons"] },
	async headers() {
		return [{ source: "/(.*)", headers: SECURITY_HEADERS }];
	},
};

export default config;
