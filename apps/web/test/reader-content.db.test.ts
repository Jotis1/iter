import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { findCourse, findSection, findUnit, listCourses, visibleActivities } from "@/features/reader/content";
import { syncContent } from "@/lib/content-sync";
import { createPrisma } from "@/lib/db";
import { COURSE, contentFolder, removeFolders, UNIT, wipeDatabase } from "./content-folder";
import { SYNC_DATABASE_URL } from "./db-setup";

const prisma = createPrisma(SYNC_DATABASE_URL);

async function load() {
	await syncContent(
		prisma,
		contentFolder([
			{ number: "1", concepts: [{ name: "primero", tests: 1 }] },
			{
				number: "1.1",
				concepts: [
					{ name: "segundo", tests: 2 },
					{ name: "tercero", tests: 1 },
				],
			},
			{ number: "1.1.1", concepts: [{ name: "cuarto", tests: 1 }] },
			{ number: "2", concepts: [{ name: "quinto", tests: 1 }] },
		]),
	);
}

const retire = (id: string) => prisma.section.update({ where: { id }, data: { retiredAt: new Date() } });

beforeEach(async () => {
	await wipeDatabase(prisma);
	await load();
});
afterAll(async () => {
	await wipeDatabase(prisma);
	await prisma.$disconnect();
	removeFolders();
});

describe("courses", () => {
	it("lists the course with its module and unit", async () => {
		const courses = await listCourses(prisma);
		expect(courses).toEqual([
			{
				id: COURSE,
				title: "Curso de prueba",
				modules: [
					{
						id: "mod",
						code: "MOD",
						title: "Módulo",
						units: [{ id: UNIT, number: 1, title: "Unidad 1" }],
					},
				],
			},
		]);
		expect(await findCourse(prisma, COURSE)).toEqual(courses[0]);
	});

	it("does not find a course that does not exist or is retired", async () => {
		expect(await findCourse(prisma, "no-existe")).toBeNull();
		await prisma.course.update({ where: { id: COURSE }, data: { retiredAt: new Date() } });
		expect(await findCourse(prisma, COURSE)).toBeNull();
		expect(await listCourses(prisma)).toEqual([]);
	});
});

describe("unit", () => {
	it("gives the subsections inside their parent and the reading order", async () => {
		const unit = await findUnit(prisma, COURSE, UNIT);
		expect(unit?.order.map((s) => s.number)).toEqual(["1", "1.1", "1.1.1", "2"]);
		expect(unit?.tree[0]?.children[0]?.children[0]?.number).toBe("1.1.1");
	});

	it("does not find the unit under another course", async () => {
		expect(await findUnit(prisma, "otro", UNIT)).toBeNull();
	});

	it("leaves a retired section and its subsections out of the index", async () => {
		await retire(`${UNIT}/1.1`);
		const unit = await findUnit(prisma, COURSE, UNIT);
		expect(unit?.order.map((s) => s.number)).toEqual(["1", "2"]);
	});
});

describe("section", () => {
	it("gives the text, the neighbours and the tests by concept order, then activity order", async () => {
		const section = await findSection(prisma, COURSE, UNIT, "1.1");
		expect(section?.section).toMatchObject({ id: `${UNIT}/1.1`, title: "Apartado 1.1" });
		expect(section?.section.body).toContain("Texto del apartado 1.1.");
		expect(section?.activities.map((a) => a.id)).toEqual([
			`${UNIT}/segundo/test-1`,
			`${UNIT}/segundo/test-2`,
			`${UNIT}/tercero/test-1`,
		]);
		expect(section?.previous?.number).toBe("1");
		expect(section?.next?.number).toBe("1.1.1");
	});

	it("does not find a section that does not exist", async () => {
		expect(await findSection(prisma, COURSE, UNIT, "9")).toBeNull();
	});

	it("does not find a retired section, nor a subsection of it", async () => {
		await retire(`${UNIT}/1.1`);
		expect(await findSection(prisma, COURSE, UNIT, "1.1")).toBeNull();
		expect(await findSection(prisma, COURSE, UNIT, "1.1.1")).toBeNull();
		expect((await findSection(prisma, COURSE, UNIT, "1"))?.next?.number).toBe("2");
	});

	it("stops showing a retired test", async () => {
		await prisma.activity.update({
			where: { id: `${UNIT}/segundo/test-1` },
			data: { retiredAt: new Date() },
		});
		const section = await findSection(prisma, COURSE, UNIT, "1.1");
		expect(section?.activities.map((a) => a.id)).not.toContain(`${UNIT}/segundo/test-1`);
	});
});

describe("visibleActivities", () => {
	it("gives the visible activities of each visible section", async () => {
		await retire(`${UNIT}/1.1`);
		await prisma.activity.update({
			where: { id: `${UNIT}/quinto/test-1` },
			data: { retiredAt: new Date() },
		});
		const bySection = (await visibleActivities(prisma, [UNIT])).get(UNIT);
		expect(Object.fromEntries(bySection ?? [])).toEqual({
			[`${UNIT}/1`]: [`${UNIT}/primero/test-1`],
			[`${UNIT}/2`]: [],
		});
	});
});
