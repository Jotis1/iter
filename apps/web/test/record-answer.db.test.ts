import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { recordAnswer } from "@/features/progress/record-answer";
import { syncContent } from "@/lib/content-sync";
import { createPrisma } from "@/lib/db";
import { contentFolder, removeFolders, testUser, UNIT, wipeDatabase } from "./content-folder";
import { SYNC_DATABASE_URL } from "./db-setup";

const prisma = createPrisma(SYNC_DATABASE_URL);
const TEST = `${UNIT}/primero/test-1`;

beforeEach(async () => {
	await wipeDatabase(prisma);
	await syncContent(
		prisma,
		contentFolder([
			{ number: "1", concepts: [{ name: "primero", tests: 1 }] },
			{ number: "1.1", concepts: [{ name: "segundo", tests: 1 }] },
		]),
	);
});
afterAll(async () => {
	await wipeDatabase(prisma);
	await prisma.$disconnect();
	removeFolders();
});

const saved = () => prisma.activityAnswer.findMany({ orderBy: { answeredAt: "asc" } });

describe("recordAnswer", () => {
	it("saves each answer apart, with its date and result, and returns the correction", async () => {
		const user = await testUser(prisma, "ana");
		const wrong = await recordAnswer(prisma, user.id, TEST, { selected: [1] });
		expect(wrong).toMatchObject({ ok: true, correct: false });
		const right = await recordAnswer(prisma, user.id, TEST, { selected: [0] });
		expect(right).toEqual({
			ok: true,
			correct: true,
			feedback: {
				options: [
					{ id: 0, text: "Esto", correct: true, selected: true, explanation: "Sí." },
					{ id: 1, text: "Aquello", correct: false, selected: false, explanation: "No." },
					{ id: 2, text: "Lo otro", correct: false, selected: false, explanation: "Tampoco." },
				],
			},
		});
		const rows = await saved();
		expect(rows.map((r) => [r.userId, r.activityId, r.correct, r.answer])).toEqual([
			[user.id, TEST, false, { selected: [1] }],
			[user.id, TEST, true, { selected: [0] }],
		]);
		expect(rows.every((r) => r.answeredAt instanceof Date)).toBe(true);
	});

	it("rejects an answer without a session and saves nothing", async () => {
		expect(await recordAnswer(prisma, null, TEST, { selected: [0] })).toEqual({
			ok: false,
			reason: "session",
		});
		expect(await saved()).toEqual([]);
	});

	it.each([
		["an option the test does not have", { selected: [5] }],
		["two options in a test with one correct", { selected: [0, 1] }],
		["something that is not an answer", "0"],
	])("rejects %s and saves nothing", async (_, answer) => {
		const user = await testUser(prisma, "ana");
		expect(await recordAnswer(prisma, user.id, TEST, answer)).toEqual({ ok: false, reason: "invalid" });
		expect(await saved()).toEqual([]);
	});

	it("rejects an activity that does not exist", async () => {
		const user = await testUser(prisma, "ana");
		expect(await recordAnswer(prisma, user.id, "no-existe", { selected: [0] })).toEqual({
			ok: false,
			reason: "not-found",
		});
	});

	it("rejects a retired activity, and one under a retired section", async () => {
		const user = await testUser(prisma, "ana");
		await prisma.activity.update({ where: { id: TEST }, data: { retiredAt: new Date() } });
		expect(await recordAnswer(prisma, user.id, TEST, { selected: [0] })).toMatchObject({ ok: false });
		await prisma.section.update({ where: { id: `${UNIT}/1` }, data: { retiredAt: new Date() } });
		expect(
			await recordAnswer(prisma, user.id, `${UNIT}/segundo/test-1`, { selected: [0] }),
		).toMatchObject({
			ok: false,
		});
		expect(await saved()).toEqual([]);
	});
});
