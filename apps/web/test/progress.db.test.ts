import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sumProgress, unitProgress, unitsProgress } from "@/features/progress/progress";
import { syncContent } from "@/lib/content-sync";
import { createPrisma } from "@/lib/db";
import {
	contentFolder,
	removeFolders,
	type SectionSpec,
	testUser,
	UNIT,
	wipeDatabase,
} from "./content-folder";
import { SYNC_DATABASE_URL } from "./db-setup";

const prisma = createPrisma(SYNC_DATABASE_URL);

// Section 1 has two tests, 1.1 one, and 2 none: it does not count
const SECTIONS: SectionSpec[] = [
	{ number: "1", concepts: [{ name: "primero", tests: 2 }] },
	{ number: "1.1", concepts: [{ name: "segundo", tests: 1 }] },
	{ number: "2" },
];
const test = (concept: string, n: number) => `${UNIT}/${concept}/test-${n}`;

async function answer(userId: string, activityId: string, correct: boolean) {
	await prisma.activityAnswer.create({
		data: { userId, activityId, correct, answer: { selected: [correct ? 0 : 1] } },
	});
}

beforeEach(async () => {
	await wipeDatabase(prisma);
	await syncContent(prisma, contentFolder(SECTIONS));
});
afterAll(async () => {
	await wipeDatabase(prisma);
	await prisma.$disconnect();
	removeFolders();
});

describe("unit progress", () => {
	it("starts with nothing read and counts only the sections with activities", async () => {
		const user = await testUser(prisma, "ana");
		const progress = await unitProgress(prisma, user.id, UNIT);
		expect(progress).toEqual({ read: new Set(), total: 2 });
	});

	it("reads a section once its last test is answered, even if wrong", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true);
		expect((await unitProgress(prisma, user.id, UNIT)).read.size).toBe(0);
		await answer(user.id, test("primero", 2), false);
		expect((await unitProgress(prisma, user.id, UNIT)).read).toEqual(new Set([`${UNIT}/1`]));
	});

	it("makes a read section pending again when a new test is published in it", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("segundo", 1), true);
		expect((await unitProgress(prisma, user.id, UNIT)).read).toEqual(new Set([`${UNIT}/1.1`]));
		await syncContent(
			prisma,
			contentFolder([
				SECTIONS[0] as SectionSpec,
				{ number: "1.1", concepts: [{ name: "segundo", tests: 2 }] },
				{ number: "2" },
			]),
		);
		expect((await unitProgress(prisma, user.id, UNIT)).read.size).toBe(0);
	});

	it("keeps the answer to a retired test but does not count the test", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true);
		await prisma.activity.update({ where: { id: test("primero", 2) }, data: { retiredAt: new Date() } });
		expect((await unitProgress(prisma, user.id, UNIT)).read).toEqual(new Set([`${UNIT}/1`]));
		await prisma.activity.update({ where: { id: test("primero", 1) }, data: { retiredAt: new Date() } });
		expect(await unitProgress(prisma, user.id, UNIT)).toEqual({ read: new Set(), total: 1 });
		expect(await prisma.activityAnswer.count({ where: { userId: user.id } })).toBe(1);
	});

	it("shows each person only their own progress", async () => {
		const ana = await testUser(prisma, "ana");
		const luis = await testUser(prisma, "luis");
		await answer(ana.id, test("segundo", 1), true);
		expect((await unitProgress(prisma, ana.id, UNIT)).read.size).toBe(1);
		expect((await unitProgress(prisma, luis.id, UNIT)).read.size).toBe(0);
	});

	it("adds the units of a course", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("segundo", 1), true);
		const units = await unitsProgress(prisma, user.id, [UNIT]);
		expect(sumProgress(units.values())).toEqual({ read: 1, total: 2 });
	});
});

describe("deleting an account", () => {
	it("deletes all its answers", async () => {
		const user = await testUser(prisma, "ana");
		await answer(user.id, test("primero", 1), true);
		await answer(user.id, test("primero", 1), false);
		await prisma.user.delete({ where: { id: user.id } });
		expect(await prisma.activityAnswer.count({ where: { userId: user.id } })).toBe(0);
	});
});
