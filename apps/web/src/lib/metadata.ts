// Metadata of each kind of page: the public ones are indexed with their card (SEO-001, SEO-002, SEO-007); the rest are
// kept out of search engines, without canonical or card (SEO-005).
import type { Metadata } from "next";
import { t } from "./messages";

/** Title, description, canonical URL and social card of a public page at `path`. */
export function publicMetadata(path: string, title: string, description: string): Metadata {
	return {
		// Absolute: the public pages carry their full title, without the « - Iter» of the template
		title: { absolute: title },
		description,
		alternates: { canonical: path },
		openGraph: {
			title,
			description,
			url: path,
			siteName: t("app.name"),
			locale: "es_ES",
			type: "website",
		},
		twitter: { card: "summary", title, description },
	};
}

/** Title of a page that needs an account, of the sign-in page or of an error page, out of search engines. */
export function internalMetadata(title: string): Metadata {
	return { title, robots: { index: false, follow: false } };
}
