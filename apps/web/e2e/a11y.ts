import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** The two themes of Regula: `dark-mode` on `<html>` comes from the stored choice (`iter-tema`) that `theme-init.js` reads. */
export const THEMES = ["light", "dark"] as const;

/** Opens `path` in `theme` before the first paint. */
export async function openIn(page: Page, path: string, theme: (typeof THEMES)[number]) {
	await page.addInitScript(
		(value) => localStorage.setItem("iter-tema", value),
		theme === "dark" ? "oscuro" : "claro",
	);
	await page.goto(path);
	await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark-mode/ : /^(?!.*dark-mode)/);
}

/**
 * No axe violations on the page as it is (TST-005), once its transitions end: a button caught halfway through fading in
 * or changing its focus style reads as low contrast.
 */
export async function expectNoAxeViolations(page: Page) {
	await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
	const { violations } = await new AxeBuilder({ page }).analyze();
	expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual(
		[],
	);
}
