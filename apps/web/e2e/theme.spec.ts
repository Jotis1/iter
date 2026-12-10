import { expect, type Page, test } from "@playwright/test";
import { expectNoAxeViolations, openIn, THEMES } from "./a11y";
import { createUser, type E2EUser } from "./session";

// Choosing the theme from the account menu (specs/app-shell, «Elegir el tema» and «Tema recordado en el navegador»)

let user: E2EUser;
test.beforeEach(async ({ context }) => {
	user = await createUser();
	await user.signIn(context);
});
test.afterEach(async () => {
	await user.remove();
});

const html = (page: Page) => page.locator("html");
const isDark = /dark-mode/;
const isLight = /^(?!.*dark-mode)/;

async function openAccount(page: Page) {
	await page.getByRole("button", { name: "Ana García" }).click();
	return page.getByRole("group", { name: "Tema" });
}

test("choosing «Oscuro» with the system in light turns the page dark at once and marks it", async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/home");
	await expect(html(page)).toHaveClass(isLight);
	const theme = await openAccount(page);
	await theme.getByRole("button", { name: "Oscuro" }).click();
	await expect(html(page)).toHaveClass(isDark);
	await expect(theme.getByRole("button", { name: "Oscuro" })).toHaveAttribute("aria-pressed", "true");
	await expect(theme.getByRole("button", { name: "Sistema" })).toHaveAttribute("aria-pressed", "false");
});

test("the theme is chosen with the keyboard alone", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/home");
	await expect(html(page)).toHaveClass(isDark);
	await page.getByRole("button", { name: "Ana García" }).focus();
	await page.keyboard.press("Enter");
	await expect(page.getByRole("menuitem", { name: "Cerrar sesión" })).toBeFocused();
	// From the menu to the «Tema» row: Tab goes on to the footer's buttons
	const light = page.getByRole("group", { name: "Tema" }).getByRole("button", { name: "Claro" });
	for (let i = 0; i < 3 && !(await light.evaluate((el) => el === document.activeElement)); i++)
		await page.keyboard.press("Tab");
	await expect(light).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(html(page)).toHaveClass(isLight);
	await expect(light).toHaveAttribute("aria-pressed", "true");
});

test("a first visit has «Sistema» marked", async ({ page }) => {
	await page.goto("/home");
	const theme = await openAccount(page);
	await expect(theme.getByRole("button", { name: "Sistema" })).toHaveAttribute("aria-pressed", "true");
});

test("the choice is remembered on reload and on other pages, from the first paint", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/home");
	await (await openAccount(page)).getByRole("button", { name: "Oscuro" }).click();
	await expect(html(page)).toHaveClass(isDark);
	// The class is checked on the HTML as first parsed, before React runs
	const firstPaint: string[] = [];
	await page.exposeFunction("reportTheme", (c: string) => firstPaint.push(c));
	await page.addInitScript(() =>
		document.addEventListener("DOMContentLoaded", () =>
			(window as unknown as { reportTheme: (c: string) => void }).reportTheme(
				document.documentElement.className,
			),
		),
	);
	await page.reload();
	await expect(html(page)).toHaveClass(isDark);
	await page.goto("/privacy");
	await expect(html(page)).toHaveClass(isDark);
	expect(firstPaint).toHaveLength(2);
	for (const c of firstPaint) expect(c).toMatch(isDark);
});

test("with «Sistema», the page follows the system when it changes with the page open", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/home");
	await expect(html(page)).toHaveClass(isLight);
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(html(page)).toHaveClass(isDark);
	await expect(html(page)).toHaveAttribute("data-tema", "sistema");
});

test("with «Claro», the page stays light when the system turns dark", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/home");
	await (await openAccount(page)).getByRole("button", { name: "Claro" }).click();
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(html(page)).toHaveAttribute("data-tema", "claro");
	await expect(html(page)).toHaveClass(isLight);
});

test("after signing out, the landing keeps the chosen theme and has no theme selector", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/home");
	await (await openAccount(page)).getByRole("button", { name: "Oscuro" }).click();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Ana García" }).click();
	await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(html(page)).toHaveClass(isDark);
	await expect(page.getByRole("group", { name: "Tema" })).toHaveCount(0);
});

for (const theme of THEMES)
	test(`the open account menu has no axe violations in the ${theme} theme`, async ({ page }) => {
		await openIn(page, "/home", theme);
		await openAccount(page);
		await expect(page.getByRole("menuitem", { name: "Cerrar sesión" })).toBeVisible();
		await expectNoAxeViolations(page);
	});
