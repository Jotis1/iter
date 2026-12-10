import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { materialFile, materialPages, pageMarkdown, pdftotext, unitMaterial } from "../src/material";
import { makePdf } from "./make-pdf";

const dirs: string[] = [];
afterEach(() => {
	for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("the material file", () => {
	it("makes headings of the lines that start a numbered section, and nothing else", () => {
		expect(
			pageMarkdown(
				"1.1.- Socialización y Ciclo Vital.\nTexto 2.- no es un título.\n1. Un punto de una lista\n2.3.- Las actitudes",
			),
		).toBe(
			"# 1.1.- Socialización y Ciclo Vital.\nTexto 2.- no es un título.\n1. Un punto de una lista\n# 2.3.- Las actitudes",
		);
	});

	it("gives back the text of each page from its marks", () => {
		const file = materialFile("u.pdf", "a".repeat(64), "pdftotext version 4.06", ["Uno", "", "Tres"]);
		expect(materialPages(file.replace(/^<!-- iter: [^\n]*\n\n/, ""))).toEqual(["Uno", "", "Tres"]);
	});

	it("refuses a PDF without text, which needs OCR", () => {
		const dir = mkdtempSync(join(tmpdir(), "iter-material-"));
		dirs.push(dir);
		const pdf = join(dir, "u.pdf");
		writeFileSync(pdf, "x");
		const extractor = { name: "pdftotext", pages: () => ["", " "] };
		expect(() => unitMaterial({ pdf, bytes: new Uint8Array([1]), extractor })).toThrow(/OCR/);
	});
});

const hasPdftotext = spawnSync("pdftotext", ["-v"]).error === undefined;

describe.skipIf(!hasPdftotext)("pdftotext, when it is installed", () => {
	it("gives the text of every page of a real PDF", () => {
		const dir = mkdtempSync(join(tmpdir(), "iter-material-"));
		dirs.push(dir);
		const pdf = join(dir, "u.pdf");
		writeFileSync(
			pdf,
			makePdf([["Primera pagina del material"], ["1.1.- Los roles", "Un rol es una conducta"]]),
		);
		const pages = pdftotext.pages(pdf);
		expect(pages).toHaveLength(2);
		expect(pages[1]).toContain("Un rol es una conducta");
		expect(pdftotext.name).toMatch(/^pdftotext/);
	});
});
