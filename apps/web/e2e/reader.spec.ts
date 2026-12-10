import { expect, type Locator, type Page, test } from "@playwright/test";
import pg from "pg";
import { expectNoAxeViolations, openIn, THEMES } from "./a11y";
import { createUser, type E2EUser } from "./session";
import { E2E_DATABASE_URL } from "./setup";

// The reader over the e2e content (e2e/content): one unit with section 1 (one test with one correct option),
// subsection 1.1 (a test with two correct options and one with one) and section 2 in draft.

const COURSE = "/courses/curso-e2e";
const UNIT = `${COURSE}/mod-01`;
const FIRST = `${UNIT}/1`;
const SECOND = `${UNIT}/1.1`;

let user: E2EUser;
test.beforeEach(async ({ context }) => {
	user = await createUser();
	await user.signIn(context);
});
test.afterEach(async () => {
	await user.remove();
});

async function answersOf(userId: string): Promise<{ activityId: string; correct: boolean }[]> {
	const db = new pg.Client({ connectionString: E2E_DATABASE_URL });
	await db.connect();
	try {
		const { rows } = await db.query(
			'select "activityId", correct from activity_answer where "userId" = $1 order by "answeredAt"',
			[userId],
		);
		return rows;
	} finally {
		await db.end();
	}
}

const question = (page: Page, text: string) => page.getByRole("group", { name: text });

/** Picks a radio option the way a person does: on its label, which React Aria lays over the hidden input. */
async function choose(group: Locator, option: string) {
	await group.getByText(option, { exact: true }).click();
	await expect(group.getByRole("radio", { name: option })).toBeChecked();
}

test.describe("course", () => {
	test("shows the module and its unit, with nothing read yet", async ({ page }) => {
		await page.goto(COURSE);
		await expect(page.getByRole("heading", { level: 1, name: "Curso de prueba" })).toBeVisible();
		await expect(page.getByRole("heading", { level: 2, name: "MOD: Módulo de prueba" })).toBeVisible();
		await expect(page.getByRole("link", { name: /Unidad 1: Unidad de prueba/ })).toHaveAttribute(
			"href",
			UNIT,
		);
		await expect(page.getByText("0 de 2 apartados leídos")).toBeVisible();
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
	});

	test("answers 404 when the course does not exist", async ({ page }) => {
		const res = await page.goto("/courses/no-existe");
		expect(res?.status()).toBe(404);
	});
});

test.describe("unit", () => {
	test("puts the subsection inside its parent and leaves the draft out", async ({ page }) => {
		await page.goto(UNIT);
		const first = page
			.getByRole("listitem")
			.filter({ has: page.getByRole("link", { name: "1. Primer apartado" }) });
		await expect(first.getByRole("link", { name: "1.1. Segundo apartado" })).toHaveAttribute(
			"href",
			SECOND,
		);
		await expect(page.getByText("Apartado en borrador")).toHaveCount(0);
		await expect(page.getByRole("navigation", { name: "Migas de pan" })).toContainText("Curso de prueba");
	});

	test("marks a section as read once its tests are answered", async ({ page }) => {
		await page.goto(FIRST);
		const test1 = question(page, "¿Qué es la socialización?");
		await choose(test1, "El crecimiento físico de una persona");
		await test1.getByRole("button", { name: "Comprobar" }).click();
		await expect(test1.getByText("No es correcto")).toBeVisible();

		await page.goto(UNIT);
		await expect(page.getByText("1 de 2 apartados leídos")).toBeVisible();
		// The row of a section is its link and its badge; its subsections hang below, in their own rows
		const row = (name: string) => page.getByRole("link", { name }).locator("..");
		await expect(row("1. Primer apartado").getByText("Leído")).toBeVisible();
		await expect(row("1.1. Segundo apartado").getByText("Leído")).toHaveCount(0);
	});
});

test.describe("section", () => {
	test("the first section has its text, breadcrumbs and only a link to the next one", async ({ page }) => {
		await page.goto(FIRST);
		await expect(page.locator("h1")).toHaveText("1. Primer apartado");
		await expect(page.getByRole("heading", { level: 2, name: "Enfoques" })).toBeVisible();
		await expect(page.locator("ol strong", { hasText: "Biológico" })).toBeVisible();
		const pager = page.getByRole("navigation", { name: "Apartado anterior y siguiente" });
		await expect(pager.getByRole("link")).toHaveCount(1);
		await expect(pager.getByRole("link")).toHaveAttribute("href", SECOND);
		await expect(page.getByRole("navigation", { name: "Migas de pan" })).toContainText(
			"Unidad 1: Unidad de prueba",
		);
	});

	test("answers 404 for a section that does not exist and for one in draft", async ({ page }) => {
		expect((await page.goto(`${UNIT}/9`))?.status()).toBe(404);
		expect((await page.goto(`${UNIT}/2`))?.status()).toBe(404);
	});

	test("a test with one correct option lets only one be marked, and checks nothing until one is", async ({
		page,
	}) => {
		await page.goto(FIRST);
		const test1 = question(page, "¿Qué es la socialización?");
		const check = test1.getByRole("button", { name: "Comprobar" });
		await expect(check).toBeDisabled();
		await choose(test1, "El crecimiento físico de una persona");
		await choose(test1, "Un trastorno de la conducta");
		await expect(test1.getByRole("radio", { checked: true })).toHaveCount(1);
		await expect(check).toBeEnabled();
	});

	test("a test with several correct options says so and lets several be marked", async ({ page }) => {
		await page.goto(SECOND);
		const multi = question(page, "¿Cuáles son agentes de socialización?");
		await expect(multi.getByText("Hay varias correctas: márcalas todas.")).toBeVisible();
		await multi.getByRole("checkbox", { name: "La familia" }).check();
		await multi.getByRole("checkbox", { name: "La escuela" }).check();
		await expect(multi.getByRole("checkbox", { checked: true })).toHaveCount(2);
	});

	test("a partial answer is wrong, and shows both correct options and every explanation", async ({
		page,
	}) => {
		await page.goto(SECOND);
		const multi = question(page, "¿Cuáles son agentes de socialización?");
		await multi.getByRole("checkbox", { name: "La familia" }).check();
		await multi.getByRole("button", { name: "Comprobar" }).click();
		await expect(multi.getByText("No es correcto")).toBeVisible();
		await expect(multi.getByText("Correcta", { exact: true })).toHaveCount(2);
		await expect(multi.getByText("Tu respuesta")).toHaveCount(1);
		for (const why of ["Es el primer agente.", "Socializa fuera de casa.", "No es un agente social."])
			await expect(multi.getByText(why)).toBeVisible();
	});

	test("answering twice keeps both answers, and the last one shows after a reload", async ({ page }) => {
		await page.goto(FIRST);
		const test1 = question(page, "¿Qué es la socialización?");
		await choose(test1, "Un trastorno de la conducta");
		await test1.getByRole("button", { name: "Comprobar" }).click();
		await expect(test1.getByText("No es correcto")).toBeVisible();
		await test1.getByRole("button", { name: "Responder otra vez" }).click();
		await choose(test1, "La adaptación de una persona a un grupo");
		await test1.getByRole("button", { name: "Comprobar" }).click();
		await expect(test1.getByText("¡Correcto!")).toBeVisible();

		expect(await answersOf(user.userId)).toEqual([
			{ activityId: "mod-01/socializacion/test-1", correct: false },
			{ activityId: "mod-01/socializacion/test-1", correct: true },
		]);
		await page.reload();
		await expect(question(page, "¿Qué es la socialización?").getByText("¡Correcto!")).toBeVisible();
	});

	test("shuffles the options on each visit, and grades the option marked, wherever it is", async ({
		page,
	}) => {
		const orders = new Set<string>();
		for (let visit = 0; visit < 10 && orders.size < 2; visit++) {
			await page.goto(FIRST);
			const labels = await question(page, "¿Qué es la socialización?")
				.getByRole("radio")
				.evaluateAll((radios) =>
					radios.map(
						(radio) =>
							radio.getAttribute("aria-label") ?? radio.closest("label")?.textContent ?? "",
					),
				);
			orders.add(labels.join("|"));
		}
		expect(orders.size).toBeGreaterThan(1);

		const test1 = question(page, "¿Qué es la socialización?");
		await choose(test1, "La adaptación de una persona a un grupo");
		await test1.getByRole("button", { name: "Comprobar" }).click();
		await expect(test1.getByText("¡Correcto!")).toBeVisible();
	});

	test("the HTML of a section not answered carries neither the solution nor the explanations", async ({
		page,
	}) => {
		const res = await page.request.get(SECOND);
		const html = await res.text();
		expect(html).toContain("¿Cuáles son agentes de socialización?");
		for (const leak of [
			"Es el primer agente.",
			"Socializa fuera de casa.",
			"Actúa desde el nacimiento.",
			'"correct"',
		])
			expect(html).not.toContain(leak);
	});

	test("a test can be answered with the keyboard alone, and the correction is announced", async ({
		page,
	}) => {
		await page.goto(FIRST);
		const test1 = question(page, "¿Qué es la socialización?");
		await test1.getByRole("radio", { name: "La adaptación de una persona a un grupo" }).focus();
		await page.keyboard.press("Space");
		await page.keyboard.press("Tab");
		await expect(test1.getByRole("button", { name: "Comprobar" })).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(test1.locator('[aria-live="polite"]')).toContainText("¡Correcto!");
		const again = test1.getByRole("button", { name: "Responder otra vez" });
		await expect(again).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(test1.getByRole("radio").first()).toBeFocused();
	});
});

test("the privacy page says what is kept of the study and that it goes with the account", async ({
	page,
}) => {
	await page.goto("/privacy");
	await expect(page.getByText(/Cada respuesta que das a una actividad/)).toContainText(
		"Se borran con tu cuenta",
	);
});

for (const theme of THEMES) {
	for (const path of [COURSE, UNIT, FIRST])
		test(`${path} has no axe violations in the ${theme} theme`, async ({ page }) => {
			await openIn(page, path, theme);
			await expectNoAxeViolations(page);
		});

	test(`a corrected test has no axe violations in the ${theme} theme`, async ({ page }) => {
		await openIn(page, SECOND, theme);
		const multi = question(page, "¿Cuáles son agentes de socialización?");
		await multi.getByRole("checkbox", { name: "La familia" }).check();
		await multi.getByRole("button", { name: "Comprobar" }).click();
		await expect(multi.getByText("No es correcto")).toBeVisible();
		await expectNoAxeViolations(page);
	});
}
