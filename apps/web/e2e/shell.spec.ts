import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, openIn, THEMES } from "./a11y";

for (const theme of THEMES)
	for (const path of ["/", "/privacy"])
		test(`${path} has no axe violations in the ${theme} theme`, async ({ page }) => {
			await openIn(page, path, theme);
			await expectNoAxeViolations(page);
		});

test("the first Tab reaches the skip link, which moves focus to the main region", async ({ page }) => {
	await page.goto("/");
	await page.keyboard.press("Tab");
	const skip = page.getByRole("link", { name: "Ir al contenido" });
	await expect(skip).toBeFocused();
	await skip.press("Enter");
	await expect(page.locator("main#content")).toBeFocused();
});

test("the landing explains Iter, has one h1 and offers Google", async ({ page }) => {
	await page.goto("/");
	await expect(page.locator("h1")).toHaveCount(1);
	await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://iter.jotis.me");
	await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("the privacy page says who to write to, without an account", async ({ page }) => {
	await page.goto("/privacy");
	await expect(page.getByRole("link", { name: "rgpd@jotis.me" })).toHaveAttribute(
		"href",
		"mailto:rgpd@jotis.me",
	);
});

test("a route that does not exist answers 404 with its own page, out of search engines", async ({ page }) => {
	const res = await page.goto("/no-existe");
	expect(res?.status()).toBe(404);
	await expect(page.getByRole("link", { name: "Volver a la portada" })).toHaveAttribute("href", "/");
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	await expectNoAxeViolations(page);
});
