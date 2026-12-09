import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { t } from "@/lib/messages";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
	metadataBase: SITE_URL,
	title: { default: t("app.name"), template: `%s - ${t("app.name")}` },
	icons: { icon: { url: "/icon.svg", type: "image/svg+xml" } },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
	// The nonce of this request's CSP (proxy.ts): with `strict-dynamic`, a script without it does not run
	const nonce = (await headers()).get("x-nonce") ?? undefined;
	return (
		// `theme-init.js` sets `dark-mode` before React hydrates, so the class differs from the server's on purpose
		<html lang="es" suppressHydrationWarning>
			<head>
				{/* Blocking on purpose: the theme has to be set before the first frame */}
				<script src="/theme-init.js" nonce={nonce} />
			</head>
			<body className="bg-primary font-body text-primary antialiased">
				{/* Regula has no skip link component yet: built with its tokens, as in its Next example (ACC-003) */}
				<a
					href="#content"
					className="fixed -top-24 left-4 z-60 rounded-lg bg-primary_alt px-3 py-2 text-sm font-semibold text-primary shadow-lg focus:top-3 focus-visible:outline-none focus-visible:shadow-focus-ring"
				>
					{t("app.skipLink")}
				</a>
				{children}
			</body>
		</html>
	);
}
