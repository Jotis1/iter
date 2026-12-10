import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, openIn, THEMES } from "./a11y";
import { createUser, type E2EUser, SESSION_COOKIE } from "./session";
import { PORT } from "./setup";

let user: E2EUser;
test.beforeEach(async () => {
	user = await createUser();
});
test.afterEach(async () => {
	await user.remove();
});

test.describe("without a session", () => {
	test("/home goes to the sign-in page, which comes back to it", async ({ page }) => {
		await page.goto("/home?tab=repaso");
		await expect(page).toHaveURL(/\/sign-in\?next=%2Fhome%3Ftab%3Drepaso$/);
		await expect(page.getByRole("heading", { level: 1, name: "Entra en Iter" })).toBeVisible();
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	});

	const NOTICES = [
		["access_denied", "No has entrado"],
		["account_not_allowed", "Iter aún no está abierto"],
		["too_many_attempts", "Demasiados intentos"],
		["sign_in_failed", "No se ha podido entrar"],
	] as const;
	for (const [error, title] of NOTICES)
		for (const theme of THEMES)
			test(`the sign-in page explains ${error} in the ${theme} theme`, async ({ page }) => {
				await openIn(page, `/sign-in?error=${error}`, theme);
				await expect(page.getByText(title)).toBeVisible();
				await expect(page.getByRole("button", { name: "Entrar con Google" })).toBeVisible();
				await expectNoAxeViolations(page);
			});

	test("too many attempts answer 429 and do not reach Google", async ({ request }) => {
		const ip = `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
		const start = () =>
			request.post("/api/auth/sign-in/social", {
				headers: { "x-forwarded-for": ip, origin: `http://localhost:${PORT}` },
				data: { provider: "google", callbackURL: "/home" },
			});
		for (let i = 0; i < 5; i++) expect((await start()).status()).toBe(200);
		expect((await start()).status()).toBe(429);
	});
});

test.describe("with a session", () => {
	test.beforeEach(async ({ context }) => {
		await user.signIn(context);
	});

	test("the landing takes the person to their home, which greets them and lists the courses", async ({
		page,
	}) => {
		await page.goto("/");
		await expect(page).toHaveURL(/\/home$/);
		await expect(page.getByRole("heading", { level: 1, name: "Hola, Ana" })).toBeVisible();
		// The empty home is checked in test/home.test.ts: the e2e database always has the e2e course
		await expect(page.getByRole("link", { name: /Curso de prueba/ })).toHaveAttribute(
			"href",
			"/courses/curso-e2e",
		);
		await expect(page.getByText("0 de 2 apartados leídos")).toBeVisible();
		await expect(page.getByText("Aún no hay cursos")).toHaveCount(0);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	});

	test("the sign-in page sends someone already in to next", async ({ page }) => {
		await page.goto("/sign-in?next=%2Fhome");
		await expect(page).toHaveURL(/\/home$/);
	});

	for (const theme of THEMES)
		test(`/home has no axe violations in the ${theme} theme`, async ({ page }) => {
			await openIn(page, "/home", theme);
			await expectNoAxeViolations(page);
		});

	test("the session cookie is out of reach of the page's scripts", async ({ page }) => {
		await page.goto("/home");
		expect(await page.evaluate(() => document.cookie)).not.toContain(SESSION_COOKIE);
	});

	test("signing out closes the session on the server, and back leads to the sign-in page", async ({
		page,
		context,
	}) => {
		await page.goto("/home");
		const stolen = (await context.cookies()).find((c) => c.name === SESSION_COOKIE);
		await page.getByRole("button", { name: "Ana García" }).click();
		await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
		await expect(page).toHaveURL(/\/$/);
		expect(await user.sessionExists()).toBe(false);

		await page.goBack();
		await page.reload();
		await expect(page).toHaveURL(/\/sign-in/);

		// The cookie of the closed session, put back by hand, opens nothing
		if (stolen) await context.addCookies([stolen]);
		await page.goto("/home");
		await expect(page).toHaveURL(/\/sign-in/);
	});
});
