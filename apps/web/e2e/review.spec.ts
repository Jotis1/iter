import { expect, type Locator, type Page, test } from "@playwright/test";
import { expectNoAxeViolations, openIn, THEMES } from "./a11y";
import { answerInThePast } from "./answers";
import { createUser, type E2EUser } from "./session";

// The review of a unit (specs/spaced-repetition) over the e2e content: concept `socializacion` with one test and
// concept `agentes` with two. The answers are written days ago so that something is due today.

const COURSE = "/courses/curso-e2e";
const UNIT = `${COURSE}/mod-01`;
const REVIEW = `${UNIT}/review`;

let user: E2EUser;
test.beforeEach(async ({ context }) => {
	user = await createUser();
	await user.signIn(context);
});
test.afterEach(async () => {
	await user.remove();
});

/** Both concepts due today: `socializacion` two days late, `agentes` one, so it goes second and asks its test-2. */
const bothDue = () =>
	answerInThePast(user.userId, [
		{ activityId: "mod-01/socializacion/test-1", correct: true, daysAgo: 3 },
		{ activityId: "mod-01/agentes/test-1", correct: false, daysAgo: 2 },
	]);

const question = (page: Page, text: string) => page.getByRole("group", { name: text });

async function choose(group: Locator, option: string) {
	await group.getByText(option, { exact: true }).click();
	await expect(group.getByRole("radio", { name: option })).toBeChecked();
}

test("the unit and the course say how many concepts are due today, and the unit links to the review", async ({
	page,
}) => {
	await bothDue();
	await page.goto(UNIT);
	await expect(page.getByText("Hoy te toca repasar 2 conceptos de esta unidad.")).toBeVisible();
	await expect(page.getByRole("link", { name: "Repasar" })).toHaveAttribute("href", REVIEW);
	await page.goto(COURSE);
	await expect(page.getByRole("link", { name: /2 conceptos para repasar hoy/ })).toBeVisible();
});

test("a unit with nothing due has no review link, and its review says so", async ({ page }) => {
	await page.goto(UNIT);
	await expect(page.getByRole("link", { name: "Repasar" })).toHaveCount(0);
	await expect(page.getByText(/para repasar hoy/)).toHaveCount(0);
	await page.goto(REVIEW);
	await expect(page.getByRole("heading", { name: "Hoy no tienes nada que repasar aquí" })).toBeVisible();
	await page.getByRole("link", { name: "Volver a la unidad" }).click();
	await expect(page).toHaveURL(UNIT);
});

test("a whole review asks one test per concept, most overdue first, and ends with the summary", async ({
	page,
}) => {
	await bothDue();
	await page.goto(UNIT);
	await page.getByRole("link", { name: "Repasar" }).click();
	await expect(page).toHaveURL(REVIEW);

	const first = question(page, "¿Qué es la socialización?");
	await expect(first.getByText("Concepto 1 de 2")).toBeVisible();
	await expect(page.getByRole("button", { name: "Siguiente" })).toHaveCount(0);
	await choose(first, "La adaptación de una persona a un grupo");
	await first.getByRole("button", { name: "Comprobar" }).click();
	await expect(first.getByText("¡Correcto!")).toBeVisible();
	await page.getByRole("button", { name: "Siguiente" }).click();

	// `agentes` asks the test never answered
	const second = question(page, "¿Qué agente actúa primero?");
	await expect(second.getByText("Concepto 2 de 2")).toBeVisible();
	await choose(second, "El trabajo");
	await second.getByRole("button", { name: "Comprobar" }).click();
	await expect(second.getByText("No es correcto")).toBeVisible();
	await page.getByRole("button", { name: "Ver el resumen" }).click();

	await expect(page.getByText("Repaso terminado")).toBeVisible();
	await expect(page.getByText(/Has acertado 1 de 2\./)).toBeVisible();
	await page.getByRole("link", { name: "Volver a la unidad" }).click();
	await expect(page).toHaveURL(UNIT);
	await expect(page.getByRole("link", { name: "Repasar" })).toHaveCount(0);
});

test("the HTML of a review carries neither the solution nor the explanations", async ({ page }) => {
	await bothDue();
	const html = await (await page.request.get(REVIEW)).text();
	expect(html).toContain("¿Qué es la socialización?");
	for (const leak of [
		"Es el primer agente.",
		"Socializa fuera de casa.",
		"Actúa desde el nacimiento.",
		'"correct"',
		'"explanation"',
	])
		expect(html).not.toContain(leak);
});

test("a review can be done with the keyboard alone", async ({ page }) => {
	await bothDue();
	await page.goto(REVIEW);
	const first = question(page, "¿Qué es la socialización?");
	await first.getByRole("radio", { name: "La adaptación de una persona a un grupo" }).focus();
	await page.keyboard.press("Space");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	await expect(first.locator('[aria-live="polite"]')).toContainText("¡Correcto!");
	await page.keyboard.press("Tab");
	await expect(page.getByRole("button", { name: "Siguiente" })).toBeFocused();
	await page.keyboard.press("Enter");

	const second = question(page, "¿Qué agente actúa primero?");
	await expect(page.locator(":focus")).toContainText("¿Qué agente actúa primero?");
	await second.getByRole("radio", { name: "La familia" }).focus();
	await page.keyboard.press("Space");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	await expect(second.locator('[aria-live="polite"]')).toContainText("¡Correcto!");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	await expect(page.locator(":focus")).toContainText("Has acertado 2 de 2.");
});

for (const theme of THEMES) {
	test(`the review has no axe violations in the ${theme} theme, before and after correcting`, async ({
		page,
	}) => {
		await bothDue();
		await openIn(page, REVIEW, theme);
		await expectNoAxeViolations(page);
		const first = question(page, "¿Qué es la socialización?");
		await choose(first, "Un trastorno de la conducta");
		await first.getByRole("button", { name: "Comprobar" }).click();
		await expect(first.getByText("No es correcto")).toBeVisible();
		await expectNoAxeViolations(page);
	});

	test(`the unit with concepts due and the empty review have no axe violations in the ${theme} theme`, async ({
		page,
	}) => {
		await openIn(page, REVIEW, theme);
		await expectNoAxeViolations(page);
		await bothDue();
		await openIn(page, UNIT, theme);
		await expectNoAxeViolations(page);
	});
}
