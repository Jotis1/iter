import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { conceptFile, metaFile, sectionFile } from "me.jotis.iter.content";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { InvalidContentError, syncContent } from "@/lib/content-sync";
import { createPrisma } from "@/lib/db";
import { SYNC_DATABASE_URL } from "./db-setup";

const prisma = createPrisma(SYNC_DATABASE_URL);
const HASH = "b".repeat(64);
const source = { file: "MOD_01.pdf", page: 3, quote_sha256: HASH };
const approved = { verdict: "approved" as const };

type Status = "draft" | "reviewed";

/** A content folder with one unit: section 1, subsection 1.1 and one concept per entry of `concepts`. */
function folder(opts: { concepts?: Record<string, Status>; section?: Status; body?: string } = {}): string {
	const root = mkdtempSync(join(tmpdir(), "iter-sync-"));
	const unit = join(root, "curso", "mod", "01-unidad");
	mkdirSync(join(unit, "sections"), { recursive: true });
	mkdirSync(join(unit, "concepts"));
	writeFileSync(join(root, "curso", "course.yaml"), metaFile({ id: "curso", title: "Curso" }));
	writeFileSync(
		join(root, "curso", "mod", "module.yaml"),
		metaFile({ id: "mod", code: "MOD", title: "Módulo", order: 1 }),
	);
	writeFileSync(
		join(unit, "unit.yaml"),
		metaFile({
			id: "mod-01",
			number: 1,
			title: "Unidad",
			material: { file: "MOD_01.pdf", sha256: HASH },
		}),
	);
	const section = (number: string, status: Status, body: string) =>
		sectionFile(
			{ id: `mod-01/${number}`, number, title: `Apartado ${number}`, status, source, review: approved },
			body,
		);
	writeFileSync(
		join(unit, "sections", "1.md"),
		section("1", opts.section ?? "reviewed", opts.body ?? "Texto."),
	);
	writeFileSync(join(unit, "sections", "1-1.md"), section("1.1", "reviewed", "Más texto."));
	const concepts = opts.concepts ?? { socializacion: "reviewed" };
	Object.entries(concepts).forEach(([name, status], i) => {
		writeFileSync(
			join(unit, "concepts", `${name}.yaml`),
			conceptFile({
				id: `mod-01/${name}`,
				section: "mod-01/1.1",
				order: i + 1,
				name,
				definition: `Definición de ${name}.`,
				status,
				source,
				review: approved,
				activities: [
					{
						id: `mod-01/${name}/test-1`,
						type: "test",
						status,
						source,
						review: approved,
						data: {
							question: `¿Qué es ${name}?`,
							options: [
								{ text: "Esto", correct: true, explanation: "Sí." },
								{ text: "Aquello", correct: false, explanation: "No." },
								{ text: "Lo otro", correct: false, explanation: "Tampoco." },
							],
						},
					},
				],
			}),
		);
	});
	folders.push(root);
	return root;
}

const folders: string[] = [];

async function wipe() {
	await prisma.activityAnswer.deleteMany();
	await prisma.activity.deleteMany();
	await prisma.concept.deleteMany();
	await prisma.section.updateMany({ data: { parentId: null } });
	await prisma.section.deleteMany();
	await prisma.unit.deleteMany();
	await prisma.module.deleteMany();
	await prisma.course.deleteMany();
}

beforeEach(wipe);
afterAll(async () => {
	await wipe();
	await prisma.$disconnect();
	for (const dir of folders) rmSync(dir, { recursive: true, force: true });
});

describe("syncContent", () => {
	it("loads what is published, parents first", async () => {
		const report = await syncContent(prisma, folder());
		expect(report.section).toEqual({ created: 2, updated: 0, retired: 0, unchanged: 0 });
		expect(report.activity.created).toBe(1);
		const sections = await prisma.section.findMany({ orderBy: { order: "asc" } });
		expect(sections.map((s) => [s.id, s.parentId, s.order])).toEqual([
			["mod-01/1", null, 1],
			["mod-01/1.1", "mod-01/1", 2],
		]);
		const activity = await prisma.activity.findUniqueOrThrow({
			where: { id: "mod-01/socializacion/test-1" },
		});
		expect(activity.data).toMatchObject({ question: "¿Qué es socializacion?" });
	});

	it("writes nothing when the same content is loaded twice", async () => {
		const root = folder();
		await syncContent(prisma, root);
		const before = await prisma.concept.findUniqueOrThrow({ where: { id: "mod-01/socializacion" } });
		const report = await syncContent(prisma, root);
		for (const counts of Object.values(report))
			expect(counts).toMatchObject({ created: 0, updated: 0, retired: 0 });
		const after = await prisma.concept.findUniqueOrThrow({ where: { id: "mod-01/socializacion" } });
		expect(after.updatedAt).toEqual(before.updatedAt);
	});

	it("updates only what changed", async () => {
		await syncContent(prisma, folder());
		const report = await syncContent(prisma, folder({ body: "Texto corregido." }));
		expect(report.section).toEqual({ created: 0, updated: 1, retired: 0, unchanged: 1 });
		expect(report.concept.unchanged).toBe(1);
	});

	it("retires a concept that is taken out, and brings it back when it returns", async () => {
		await syncContent(prisma, folder({ concepts: { socializacion: "reviewed", rol: "reviewed" } }));
		const removed = await syncContent(prisma, folder({ concepts: { socializacion: "reviewed" } }));
		expect(removed.concept.retired).toBe(1);
		expect(removed.activity.retired).toBe(1);
		const rol = await prisma.concept.findUniqueOrThrow({ where: { id: "mod-01/rol" } });
		expect(rol.retiredAt).not.toBeNull();

		const back = await syncContent(
			prisma,
			folder({ concepts: { socializacion: "reviewed", rol: "reviewed" } }),
		);
		expect(back.concept.updated).toBe(1);
		expect(
			(await prisma.concept.findUniqueOrThrow({ where: { id: "mod-01/rol" } })).retiredAt,
		).toBeNull();
	});

	it("never writes a draft", async () => {
		await syncContent(prisma, folder({ concepts: { socializacion: "reviewed", rol: "draft" } }));
		expect(await prisma.concept.findUnique({ where: { id: "mod-01/rol" } })).toBeNull();
		expect(await prisma.activity.findUnique({ where: { id: "mod-01/rol/test-1" } })).toBeNull();
	});

	it("retires what goes back to draft", async () => {
		await syncContent(prisma, folder());
		const report = await syncContent(prisma, folder({ concepts: { socializacion: "draft" } }));
		expect(report.concept.retired).toBe(1);
	});

	it("does not publish anything under a draft section", async () => {
		const report = await syncContent(prisma, folder({ section: "draft" }));
		expect(report.section.created).toBe(0);
		expect(report.concept.created).toBe(0);
		expect(await prisma.unit.count()).toBe(0);
	});

	it("changes nothing when the content is invalid", async () => {
		await syncContent(prisma, folder());
		const invalid = folder({ body: "Con <b>HTML</b>." });
		await expect(syncContent(prisma, invalid)).rejects.toThrow(InvalidContentError);
		await expect(syncContent(prisma, invalid)).rejects.toThrow(/1\.md \(body\)/);
		expect((await prisma.section.findUniqueOrThrow({ where: { id: "mod-01/1" } })).body).toBe("Texto.");
	});
});
