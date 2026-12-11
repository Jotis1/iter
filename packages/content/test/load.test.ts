import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadContent } from "../src";
import { edit, unitFile, validCopy } from "./helpers";

const CONCEPT = "concepts/socializacion.yaml";
const SECTION = "sections/1-primero.md";
const SUBSECTION = "sections/1-1-segundo.md";

describe("loadContent", () => {
	it("reads the valid fixture flat, with every element pointing to its parent", () => {
		const { content, problems } = loadContent(validCopy());
		expect(problems).toEqual([]);
		expect(content.courses.map((c) => c.id)).toEqual(["curso-demo"]);
		expect(content.units[0]).toMatchObject({ id: "mod-01", moduleId: "mod" });
		expect(content.sections.map((s) => [s.id, s.parentId])).toEqual([
			["mod-01/1.1", "mod-01/1"],
			["mod-01/1", null],
		]);
		expect(content.concepts[0]).toMatchObject({ sectionId: "mod-01/1.1", unitId: "mod-01" });
		expect(content.activities[0]).toMatchObject({
			conceptId: "mod-01/socializacion",
			order: 1,
			type: "test",
		});
	});

	describe("hierarchy", () => {
		it("fails when a subsection's parent does not exist", () => {
			const root = validCopy();
			edit(unitFile(root, SUBSECTION), 'number: "1.1"', 'number: "3.1"');
			edit(unitFile(root, SUBSECTION), "id: mod-01/1.1", "id: mod-01/3.1");
			edit(unitFile(root, CONCEPT), "section: mod-01/1.1", "section: mod-01/3.1");
			expect(loadContent(root).problems).toEqual([
				{
					file: expect.stringContaining("1-1-segundo.md"),
					field: "number",
					message: expect.stringContaining("mod-01/3"),
				},
			]);
		});

		it("names both files when two units of a module share an id", () => {
			const root = validCopy();
			const other = join(root, "curso-demo", "mod", "02-otra");
			mkdirSync(other);
			copyFileSync(unitFile(root, "unit.yaml"), join(other, "unit.yaml"));
			const { problems } = loadContent(root);
			expect(problems).toContainEqual({
				file: "curso-demo/mod/02-otra/unit.yaml",
				field: "id",
				message: expect.stringContaining("curso-demo/mod/01-unidad-demo/unit.yaml"),
			});
		});

		it("checks that ids follow their parents", () => {
			const root = validCopy();
			edit(unitFile(root, "unit.yaml"), "id: mod-01", "id: mod-1");
			expect(loadContent(root).problems).toContainEqual(
				expect.objectContaining({ file: expect.stringContaining("unit.yaml"), field: "id" }),
			);
		});

		it("rejects anything else inside a unit, such as a loose activities file", () => {
			const root = validCopy();
			writeFileSync(unitFile(root, "activities.yaml"), "- type: test\n");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ file: expect.stringContaining("activities.yaml") }),
			]);
		});
	});

	describe("lesson text", () => {
		it("fails when a section has no lesson text", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "Texto de la lección del primer apartado, con **negrita**.", "");
			expect(loadContent(root).problems).toEqual([
				{ file: expect.stringContaining("1-primero.md"), field: "body", message: expect.any(String) },
			]);
		});

		it("does not accept HTML in the lesson text", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "con **negrita**", "con <script>alert(1)</script>");
			expect(loadContent(root).problems).toEqual([
				{
					file: expect.stringContaining("1-primero.md"),
					field: "body",
					message: expect.stringContaining("HTML"),
				},
			]);
		});
	});

	describe("concepts", () => {
		it("names the file and the field when a concept has no definition", () => {
			const root = validCopy();
			edit(
				unitFile(root, CONCEPT),
				"definition: Proceso por el que una persona se integra en un grupo y asume sus normas.\n",
				"",
			);
			expect(loadContent(root).problems).toEqual([
				{
					file: expect.stringContaining("socializacion.yaml"),
					field: "definition",
					message: expect.any(String),
				},
			]);
		});

		it("fails when an activity is not inside a concept", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "review:\n", "activities: []\nreview:\n");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ file: expect.stringContaining("1-primero.md") }),
			]);
		});

		it("fails when a concept points to a section that does not exist", () => {
			const root = validCopy();
			edit(unitFile(root, CONCEPT), "section: mod-01/1.1", "section: mod-01/9");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ field: "section", message: expect.stringContaining("mod-01/9") }),
			]);
		});
	});

	describe("source reference", () => {
		it("names the concept when it has no source", () => {
			const root = validCopy();
			edit(
				unitFile(root, CONCEPT),
				`source:\n    file: MOD_01.pdf\n    page: 3\n    quote_sha256: ${"a".repeat(64)}\nreview:\n    verdict: approved\nactivities:`,
				"review:\n  verdict: approved\nactivities:",
			);
			expect(loadContent(root).problems).toEqual([
				{
					file: expect.stringContaining("socializacion.yaml"),
					field: "source",
					message: expect.any(String),
				},
			]);
		});

		it("does not accept a quote in clear text", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "  page: 2\n", "  page: 2\n  quote: el texto original\n");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ file: expect.stringContaining("1-primero.md"), field: "source" }),
			]);
		});

		it("does not accept a path as the source file", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "file: MOD_01.pdf", "file: D:/cursos/MOD_01.pdf");
			expect(loadContent(root).problems).toEqual([expect.objectContaining({ field: "source.file" })]);
		});
	});

	describe("strict schemas", () => {
		it("does not accept an unknown field", () => {
			const root = validCopy();
			edit(unitFile(root, "unit.yaml"), "number: 1\n", "number: 1\ncolor: rojo\n");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ file: expect.stringContaining("unit.yaml") }),
			]);
		});
	});

	describe("review states", () => {
		it("does not accept `published` in a file", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "status: reviewed", "status: published");
			expect(loadContent(root).problems).toEqual([expect.objectContaining({ field: "status" })]);
		});

		it("does not accept `reviewed` without the verifier's approval", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "review:\n  verdict: approved\n", "");
			expect(loadContent(root).problems).toEqual([expect.objectContaining({ field: "review" })]);
		});

		it("accepts `reviewed` approved by the responsible person", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "verdict: approved\n", "verdict: approved\n  by: person\n");
			expect(loadContent(root).problems).toEqual([]);
		});

		it("does not accept a rejection by the responsible person", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "status: reviewed", "status: draft");
			edit(
				unitFile(root, SECTION),
				"verdict: approved\n",
				"verdict: rejected\n  by: person\n  reasons:\n    - No se entiende.\n",
			);
			expect(loadContent(root).problems).toEqual([expect.objectContaining({ field: "review.by" })]);
		});

		it("keeps a rejection in draft, with its reasons", () => {
			const root = validCopy();
			edit(unitFile(root, SECTION), "status: reviewed", "status: draft");
			edit(
				unitFile(root, SECTION),
				"verdict: approved",
				"verdict: rejected\n  reasons:\n    - La definición contradice el material.",
			);
			expect(loadContent(root).problems).toEqual([]);
			edit(unitFile(root, SECTION), "\n  reasons:\n    - La definición contradice el material.", "");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ field: "review.reasons" }),
			]);
		});
	});

	describe("activities", () => {
		it("names the type and the file when the type is not registered", () => {
			const root = validCopy();
			edit(unitFile(root, CONCEPT), "type: test", "type: crucigrama");
			expect(loadContent(root).problems).toEqual([
				{
					file: expect.stringContaining("socializacion.yaml"),
					field: "activities.0.type",
					message: expect.stringContaining("crucigrama"),
				},
			]);
		});

		it("checks an activity's data with its type", () => {
			const root = validCopy();
			edit(unitFile(root, CONCEPT), "correct: true", "correct: false");
			expect(loadContent(root).problems).toEqual([
				expect.objectContaining({ field: "activities.0.data.options" }),
			]);
		});
	});

	it("reports a missing folder", () => {
		expect(loadContent(join(validCopy(), "nope")).problems).toEqual([
			expect.objectContaining({ file: "." }),
		]);
	});
});
