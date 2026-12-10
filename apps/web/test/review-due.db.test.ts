import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { dueConcepts } from "@/features/review/due";
import { syncContent } from "@/lib/content-sync";
import { createPrisma } from "@/lib/db";
import {
	contentFolder,
	removeFolders,
	type SectionSpec,
	testUser,
	UNIT,
	UNIT_2,
	wipeDatabase,
} from "./content-folder";
import { SYNC_DATABASE_URL } from "./db-setup";

// specs/spaced-repetition, «Qué toca hoy», «Primera respuesta» and «Qué test se pregunta», over the database.

const prisma = createPrisma(SYNC_DATABASE_URL);

const SECTIONS: SectionSpec[] = [
	{ number: "1", concepts: [{ name: "primero", tests: 2 }] },
	{ number: "1.1", concepts: [{ name: "segundo", tests: 1 }] },
	{ number: "2", concepts: [{ name: "tercero", tests: 1 }] },
];
const SECOND_UNIT: SectionSpec[] = [{ number: "1", concepts: [{ name: "otro", tests: 1 }] }];
const concept = (name: string, unit = UNIT) => `${unit}/${name}`;
const test = (name: string, n: number, unit = UNIT) => `${unit}/${name}/test-${n}`;

/** Noon in Madrid on 10 March 2026, and the days around it. */
const day = (n: number) => new Date(Date.UTC(2026, 2, n, 11));
const NOW = day(10);

async function answer(userId: string, activityId: string, correct: boolean, at: Date) {
	await prisma.activityAnswer.create({
		data: { userId, activityId, correct, answer: { selected: [correct ? 0 : 1] }, answeredAt: at },
	});
}

const dueIn = async (userId: string, unit = UNIT, now = NOW) =>
	(await dueConcepts(prisma, userId, [unit], now)).get(unit) ?? [];

beforeEach(async () => {
	await wipeDatabase(prisma);
	await syncContent(prisma, contentFolder(SECTIONS, SECOND_UNIT));
});
afterAll(async () => {
	await wipeDatabase(prisma);
	await prisma.$disconnect();
	removeFolders();
});

describe("dueConcepts", () => {
	it("has nothing due for an account with no answers", async () => {
		const user = await testUser(prisma, "ana");
		expect(await dueIn(user.id)).toEqual([]);
	});

	it("makes a concept answered for the first time due the next day, not the same day", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true, day(10));
		expect(await dueIn(user.id, UNIT, day(10))).toEqual([]);
		expect((await dueIn(user.id, UNIT, day(11))).map((d) => d.conceptId)).toEqual([concept("primero")]);
	});

	it("keeps an overdue concept due, most overdue first, then in reading order", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("tercero", 1), false, day(4));
		await answer(user.id, test("segundo", 1), true, day(8));
		await answer(user.id, test("primero", 1), true, day(8));
		expect(await dueIn(user.id)).toEqual([
			{
				conceptId: concept("tercero"),
				sectionId: `${UNIT}/2`,
				activityId: test("tercero", 1),
				overdue: 5,
			},
			{
				conceptId: concept("primero"),
				sectionId: `${UNIT}/1`,
				activityId: test("primero", 2),
				overdue: 1,
			},
			{
				conceptId: concept("segundo"),
				sectionId: `${UNIT}/1.1`,
				activityId: test("segundo", 1),
				overdue: 1,
			},
		]);
	});

	it("leaves out a concept that is not due yet", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true, day(1));
		await answer(user.id, test("primero", 2), true, day(2)); // box 2, due on the 5th
		await answer(user.id, test("primero", 1), true, day(5)); // box 3, due on the 12th
		expect(await dueIn(user.id)).toEqual([]);
	});

	it("stops asking a retired concept, and a concept under a retired section", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true, day(8));
		await answer(user.id, test("segundo", 1), true, day(8));
		await prisma.concept.update({ where: { id: concept("primero") }, data: { retiredAt: new Date() } });
		await prisma.section.update({ where: { id: `${UNIT}/1.1` }, data: { retiredAt: new Date() } });
		expect(await dueIn(user.id)).toEqual([]);
	});

	it("does not ask a retired test, but its answers still count", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true, day(1));
		await answer(user.id, test("primero", 1), true, day(2)); // box 2, due on the 5th
		await prisma.activity.update({ where: { id: test("primero", 1) }, data: { retiredAt: new Date() } });
		expect(await dueIn(user.id)).toEqual([
			{
				conceptId: concept("primero"),
				sectionId: `${UNIT}/1`,
				activityId: test("primero", 2),
				overdue: 5,
			},
		]);
	});

	it("stops asking a concept whose tests are all retired", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("segundo", 1), true, day(1));
		await prisma.activity.update({ where: { id: test("segundo", 1) }, data: { retiredAt: new Date() } });
		expect(await dueIn(user.id)).toEqual([]);
	});

	it("only counts the answers of the account", async () => {
		const ana = await testUser(prisma, "ana");
		const luis = await testUser(prisma, "luis");
		await answer(luis.id, test("primero", 1), true, day(1));
		expect(await dueIn(ana.id)).toEqual([]);
	});

	it("gives what is due in each unit of a course in one call", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true, day(8));
		await answer(user.id, test("otro", 1, UNIT_2), false, day(9));
		await answer(user.id, test("tercero", 1), true, day(9));
		const due = await dueConcepts(prisma, user.id, [UNIT, UNIT_2], NOW);
		expect(due.get(UNIT)?.map((d) => d.conceptId)).toEqual([concept("primero"), concept("tercero")]);
		expect(due.get(UNIT_2)?.map((d) => d.conceptId)).toEqual([concept("otro", UNIT_2)]);
	});
});
