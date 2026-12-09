import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** The two themes of Regula: `dark-mode` on `<html>` comes from the stored choice that `theme-init.js` reads. */
export const THEMES = ["light", "dark"] as const;

/** Opens `path` in `theme` before the first paint. */
export async function openIn(page: Page, path: string, theme: (typeof THEMES)[number]) {
	await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
	await page.goto(path);
	await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark-mode/ : /^(?!.*dark-mode)/);
}

/** No axe violations on the page as it is (TST-005). */
export async function expectNoAxeViolations(page: Page) {
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual(
		[],
	);
}
