// A content folder for the database tests of the reader and the progress: one course, one module, one unit, and the
// sections, concepts and tests asked for, all in `reviewed`. It is written with the same functions as real content.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { conceptFile, metaFile, sectionFile } from "me.jotis.iter.content";
import type { PrismaClient } from "@/lib/generated/prisma/client";

const HASH = "c".repeat(64);
const source = { file: "MOD_01.pdf", page: 1, quote_sha256: HASH };
const review = { verdict: "approved" as const };

/** A section of the folder: its number and its concepts, each with how many tests it has. */
export type SectionSpec = { number: string; concepts?: { name: string; tests: number }[] };

/** The ids the folder gives: course `curso`, unit `mod-01`, section `mod-01/<number>`, test `mod-01/<concept>/test-<n>`. */
export const COURSE = "curso";
export const UNIT = "mod-01";

const folders: string[] = [];

/** Writes the folder and returns its root. Sections are in the order given among their siblings. */
export function contentFolder(sections: SectionSpec[]): string {
	const root = mkdtempSync(join(tmpdir(), "iter-reader-"));
	folders.push(root);
	const unit = join(root, COURSE, "mod", "01-unidad");
	mkdirSync(join(unit, "sections"), { recursive: true });
	mkdirSync(join(unit, "concepts"));
	writeFileSync(join(root, COURSE, "course.yaml"), metaFile({ id: COURSE, title: "Curso de prueba" }));
	writeFileSync(
		join(root, COURSE, "mod", "module.yaml"),
		metaFile({ id: "mod", code: "MOD", title: "Módulo", order: 1 }),
	);
	writeFileSync(
		join(unit, "unit.yaml"),
		metaFile({ id: UNIT, number: 1, title: "Unidad", material: { file: "MOD_01.pdf", sha256: HASH } }),
	);
	for (const spec of sections) {
		writeFileSync(
			join(unit, "sections", `${spec.number.replaceAll(".", "-")}.md`),
			sectionFile(
				{
					id: `${UNIT}/${spec.number}`,
					number: spec.number,
					title: `Apartado ${spec.number}`,
					status: "reviewed",
					source,
					review,
				},
				`Texto del apartado ${spec.number}.`,
			),
		);
		(spec.concepts ?? []).forEach((concept, i) => {
			writeFileSync(
				join(unit, "concepts", `${concept.name}.yaml`),
				conceptFile({
					id: `${UNIT}/${concept.name}`,
					section: `${UNIT}/${spec.number}`,
					order: i + 1,
					name: concept.name,
					definition: `Definición de ${concept.name}.`,
					status: "reviewed",
					source,
					review,
					activities: Array.from({ length: concept.tests }, (_, n) => ({
						id: `${UNIT}/${concept.name}/test-${n + 1}`,
						type: "test",
						status: "reviewed" as const,
						source,
						review,
						data: {
							question: `¿Pregunta ${n + 1} de ${concept.name}?`,
							options: [
								{ text: "Esto", correct: true, explanation: "Sí." },
								{ text: "Aquello", correct: false, explanation: "No." },
								{ text: "Lo otro", correct: false, explanation: "Tampoco." },
							],
						},
					})),
				}),
			);
		});
	}
	return root;
}

/** Deletes the folders written so far. */
export function removeFolders() {
	for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/** Empties the content, the answers and the test users of the database. */
export async function wipeDatabase(prisma: PrismaClient) {
	await prisma.activityAnswer.deleteMany();
	await prisma.user.deleteMany({ where: { id: { startsWith: "test-" } } });
	await prisma.activity.deleteMany();
	await prisma.concept.deleteMany();
	await prisma.section.updateMany({ data: { parentId: null } });
	await prisma.section.deleteMany();
	await prisma.unit.deleteMany();
	await prisma.module.deleteMany();
	await prisma.course.deleteMany();
}

/** A user of the tests, whose id starts with `test-`. */
export async function testUser(prisma: PrismaClient, name: string) {
	return prisma.user.create({ data: { id: `test-${name}`, name, email: `${name}@example.com` } });
}
