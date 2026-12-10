import { expect, type Locator, type Page, test } from "@playwright/test";
import { expectNoAxeViolations, openIn, THEMES } from "./a11y";
import { answerInThePast } from "./answers";
import { createUser, type E2EUser } from "./session";

// The four activity types of activity-types-more (specs/activity-types) over the e2e content of `curso-tipos`: section
// 1 with a true-false and a gaps activity (concept `actitud`), an ordering (`fases`) and a matching (`agentes`).

const UNIT = "/courses/curso-tipos/tip-01";
const SECTION = `${UNIT}/1`;
const REVIEW = `${UNIT}/review`;

const STATEMENT = "Las actitudes son innatas.";
const MATCHING = "Relaciona cada agente con su papel.";
const ORDERING = "Ordena las fases de la relación entre grupos.";
const GAPS = "Completa el texto con las palabras de la lista.";
const ORDER = ["Contacto", "Conflicto", "Acomodación", "Asimilación"];

let user: E2EUser;
test.beforeEach(async ({ context }) => {
	user = await createUser();
	await user.signIn(context);
});
test.afterEach(async () => {
	await user.remove();
});

const activity = (page: Page, title: string) => page.getByRole("group", { name: title });

/** Picks `option` in the `Select` named `name`, with the mouse. */
async function pick(group: Locator, name: string, option: string) {
	await group.getByRole("button", { name: new RegExp(name) }).click();
	await group.page().getByRole("option", { name: option, exact: true }).click();
}

/** Picks `option` in the `Select` named `name` with the keyboard only: focus, open, walk down to it, choose. */
async function pickWithKeys(group: Locator, name: string, option: string) {
	const page = group.page();
	await group.getByRole("button", { name: new RegExp(name) }).focus();
	await page.keyboard.press("Enter");
	const target = page.getByRole("option", { name: option, exact: true });
	for (let i = 0; i < 8 && !(await target.evaluate((el) => el === document.activeElement)); i++)
		await page.keyboard.press("ArrowDown");
	await expect(target).toBeFocused();
	await page.keyboard.press("Enter");
}

/** The items of an ordering as they are shown now. */
const shownOrder = (group: Locator) =>
	group.locator("[data-item]").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.item));

/** Moves the items of an ordering, with the mouse, until they are in `target`. */
async function orderAs(group: Locator, target: string[]) {
	for (let i = 0; i < target.length; i++) {
		let current = (await shownOrder(group)) as string[];
		while (current.indexOf(target[i] as string) > i) {
			await group.getByRole("button", { name: `Subir «${target[i]}»` }).click();
			current = (await shownOrder(group)) as string[];
		}
	}
	expect(await shownOrder(group)).toEqual(target);
}

test.describe("true-false", () => {
	test("«Verdadero» to a false statement is wrong, and shows it was false and why («Fallo»)", async ({
		page,
	}) => {
		await page.goto(SECTION);
		const tf = activity(page, STATEMENT);
		await expect(tf.getByRole("button", { name: "Comprobar" })).toBeDisabled();
		await tf.getByText("Verdadero", { exact: true }).click();
		await tf.getByRole("button", { name: "Comprobar" }).click();
		await expect(tf.getByText("No es correcto")).toBeVisible();
		await expect(tf.getByText("Es falso.")).toBeVisible();
		await expect(tf.getByText("Tu respuesta: Verdadero")).toBeVisible();
		await expect(tf.getByText("Las actitudes se aprenden de los grupos.")).toBeVisible();
		await expect(tf.getByRole("button", { name: "Responder otra vez" })).toBeFocused();
	});

	test("is answered with the keyboard alone", async ({ page }) => {
		await page.goto(SECTION);
		const tf = activity(page, STATEMENT);
		await tf.getByRole("radio", { name: "Verdadero" }).focus();
		await page.keyboard.press("ArrowDown");
		await expect(tf.getByRole("radio", { name: "Falso" })).toBeChecked();
		await page.keyboard.press("Tab");
		await expect(tf.getByRole("button", { name: "Comprobar" })).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(tf.getByText("¡Correcto!")).toBeVisible();
		await page.keyboard.press("Enter");
		await expect(tf.getByRole("radio", { name: "Verdadero" })).toBeFocused();
	});
});

test.describe("matching", () => {
	test("does not send until every left item has its pair («Sin terminar»)", async ({ page }) => {
		await page.goto(SECTION);
		const m = activity(page, MATCHING);
		await pick(m, "Familia", "Socialización primaria");
		await pick(m, "Escuela", "Normas fuera de casa");
		await expect(m.getByRole("button", { name: "Comprobar" })).toBeDisabled();
	});

	test("one wrong pair makes it wrong, and shows the right ones, the wrong one with its pair and the explanation («Una pareja mal»)", async ({
		page,
	}) => {
		await page.goto(SECTION);
		const m = activity(page, MATCHING);
		await pick(m, "Familia", "Socialización primaria");
		await pick(m, "Escuela", "Modelos de conducta");
		await pick(m, "Medios", "Normas fuera de casa");
		await m.getByRole("button", { name: "Comprobar" }).click();
		await expect(m.getByText("No es correcto")).toBeVisible();
		await expect(m.getByText("Bien")).toHaveCount(1);
		await expect(m.getByText("Mal")).toHaveCount(2);
		await expect(m.getByText("Iba con: Normas fuera de casa")).toBeVisible();
		await expect(m.getByText("Cada agente socializa de una forma distinta.")).toBeVisible();
	});

	test("is answered with the keyboard alone", async ({ page }) => {
		await page.goto(SECTION);
		const m = activity(page, MATCHING);
		await pickWithKeys(m, "Familia", "Socialización primaria");
		await pickWithKeys(m, "Escuela", "Normas fuera de casa");
		await pickWithKeys(m, "Medios", "Modelos de conducta");
		await m.getByRole("button", { name: "Comprobar" }).focus();
		await page.keyboard.press("Enter");
		await expect(m.getByText("¡Correcto!")).toBeVisible();
		await expect(m.getByRole("button", { name: "Responder otra vez" })).toBeFocused();
	});
});

test.describe("ordering", () => {
	test("never shows the items in the right order («Orden barajado»)", async ({ page }) => {
		for (let visit = 0; visit < 3; visit++) {
			await page.goto(SECTION);
			const shown = await shownOrder(activity(page, ORDERING));
			expect([...(shown as string[])].sort()).toEqual([...ORDER].sort());
			expect(shown).not.toEqual(ORDER);
		}
	});

	test("moving an item with the keyboard keeps the focus on it and announces its place («Mover con el teclado»)", async ({
		page,
	}) => {
		await page.goto(SECTION);
		const o = activity(page, ORDERING);
		const [first, second] = (await shownOrder(o)) as string[];
		await o.getByRole("button", { name: `Bajar «${first}»` }).focus();
		await page.keyboard.press("Enter");
		expect(((await shownOrder(o)) as string[]).slice(0, 2)).toEqual([second, first]);
		await expect(o.getByRole("button", { name: `Bajar «${first}»` })).toBeFocused();
		await expect(o.getByText(`«${first}»: posición 2 de 4`)).toBeAttached();
	});

	test("the right order is right, and a wrong one marks each place and gives what went there", async ({
		page,
	}) => {
		await page.goto(SECTION);
		const o = activity(page, ORDERING);
		await orderAs(o, ["Conflicto", "Contacto", "Acomodación", "Asimilación"]);
		await o.getByRole("button", { name: "Comprobar" }).click();
		await expect(o.getByText("No es correcto")).toBeVisible();
		await expect(o.getByText("Aquí iba: Contacto")).toBeVisible();
		await expect(o.getByText("Mal")).toHaveCount(2);
		await o.getByRole("button", { name: "Responder otra vez" }).click();
		await orderAs(o, ORDER);
		await o.getByRole("button", { name: "Comprobar" }).click();
		await expect(o.getByText("¡Correcto!")).toBeVisible();
	});
});

test.describe("gaps", () => {
	test("one wrong gap makes it wrong, and shows the right one, the wrong one with its word and the explanation («Un hueco mal»)", async ({
		page,
	}) => {
		await page.goto(SECTION);
		const g = activity(page, GAPS);
		await pick(g, "Hueco 1", "actitud");
		await expect(g.getByRole("button", { name: "Comprobar" })).toBeDisabled();
		await pick(g, "Hueco 2", "reflejo");
		await g.getByRole("button", { name: "Comprobar" }).click();
		await expect(g.getByText("No es correcto")).toBeVisible();
		await expect(g.getByText("Iba: objeto o idea")).toBeVisible();
		await expect(g.getByText("Así define el material la actitud.")).toBeVisible();
	});

	test("is answered with the keyboard alone, and the result is announced («Huecos con el teclado»)", async ({
		page,
	}) => {
		await page.goto(SECTION);
		const g = activity(page, GAPS);
		await pickWithKeys(g, "Hueco 1", "actitud");
		await pickWithKeys(g, "Hueco 2", "objeto o idea");
		await g.getByRole("button", { name: "Comprobar" }).focus();
		await page.keyboard.press("Enter");
		await expect(g.locator("[aria-live=polite]").getByText("¡Correcto!")).toBeVisible();
		await page.keyboard.press("Enter");
		await expect(g.getByRole("button", { name: /Hueco 1/ })).toBeFocused();
	});

	test("fits a 360 px screen", async ({ page }) => {
		await page.setViewportSize({ width: 360, height: 800 });
		await page.goto(SECTION);
		const g = activity(page, GAPS);
		const box = await g.boundingBox();
		expect(box?.width).toBeLessThanOrEqual(360);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
		await g.screenshot({ path: test.info().outputPath("gaps-360.png") });
	});
});

test("the HTML of a section with the new types carries none of their solutions («HTML con los tipos nuevos»)", async ({
	page,
}) => {
	const html = await (await page.request.get(SECTION)).text();
	for (const secret of [
		"Las actitudes se aprenden de los grupos.",
		"Cada agente socializa de una forma distinta.",
		"Es el orden del ciclo de relaciones.",
		"Así define el material la actitud.",
		'"correct"',
		'"right":"',
		'"gaps":[',
		'"distractors"',
		'"pairs"',
	])
		expect(html, secret).not.toContain(secret);
	expect(html).not.toContain(ORDER.join('","'));
});

test("the review asks a matching as a matching, and offers the next one after correcting it («Repaso con otro tipo»)", async ({
	page,
}) => {
	await answerInThePast(user.userId, [
		{ activityId: "tip-01/agentes/matching-1", correct: false, daysAgo: 2 },
		{ activityId: "tip-01/fases/ordering-1", correct: true, daysAgo: 1 },
	]);
	await page.goto(REVIEW);
	const m = activity(page, MATCHING);
	await pick(m, "Familia", "Socialización primaria");
	await pick(m, "Escuela", "Normas fuera de casa");
	await pick(m, "Medios", "Modelos de conducta");
	await m.getByRole("button", { name: "Comprobar" }).click();
	await expect(m.getByText("¡Correcto!")).toBeVisible();
	await page.getByRole("button", { name: "Siguiente" }).click();
	await expect(activity(page, ORDERING)).toBeVisible();
});

for (const theme of THEMES)
	test(`the section with the new types has no axe violations in the ${theme} theme, before and after correcting`, async ({
		page,
	}) => {
		await openIn(page, SECTION, theme);
		await expectNoAxeViolations(page);
		const tf = activity(page, STATEMENT);
		await tf.getByText("Falso", { exact: true }).click();
		await tf.getByRole("button", { name: "Comprobar" }).click();
		const m = activity(page, MATCHING);
		await pick(m, "Familia", "Socialización primaria");
		await pick(m, "Escuela", "Modelos de conducta");
		await pick(m, "Medios", "Normas fuera de casa");
		await m.getByRole("button", { name: "Comprobar" }).click();
		const o = activity(page, ORDERING);
		await o.getByRole("button", { name: "Comprobar" }).click();
		const g = activity(page, GAPS);
		await pick(g, "Hueco 1", "actitud");
		await pick(g, "Hueco 2", "reflejo");
		await g.getByRole("button", { name: "Comprobar" }).click();
		await expect(page.getByRole("button", { name: "Responder otra vez" })).toHaveCount(4);
		await expectNoAxeViolations(page);
	});
