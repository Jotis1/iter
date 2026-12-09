// Where Iter lives: the base of canonical URLs, the sitemap and the social cards.

/** The public origin of Iter. */
export const SITE_URL = new URL("https://iter.jotis.me");

/** The pages anyone can see without an account: the only ones that are indexed (SEO-003, SEO-005). */
export const PUBLIC_PATHS = ["/", "/privacy"] as const;
