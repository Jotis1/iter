import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkReplace, IngestError, pdfPath, sourcesDir } from "../src/config";

const dirs: string[] = [];
const temp = () => {
	const d = mkdtempSync(join(tmpdir(), "iter-config-"));
	dirs.push(d);
	return d;
};
afterEach(() => {
	for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("sourcesDir", () => {
	it("names the variable when it is missing", () => {
		expect(() => sourcesDir({}, temp())).toThrow(/ITER_SOURCES_DIR/);
		expect(() => sourcesDir({ ITER_SOURCES_DIR: "  " }, temp())).toThrow(IngestError);
	});

	it("refuses a folder inside the repo", () => {
		const repo = temp();
		mkdirSync(join(repo, "material"));
		expect(() => sourcesDir({ ITER_SOURCES_DIR: join(repo, "material") }, repo)).toThrow(
			/dentro del repo/,
		);
		expect(() => sourcesDir({ ITER_SOURCES_DIR: repo }, repo)).toThrow(/dentro del repo/);
	});

	it("refuses a link outside that points inside the repo", () => {
		const repo = temp();
		mkdirSync(join(repo, "material"));
		const link = join(temp(), "enlace");
		symlinkSync(join(repo, "material"), link, "junction");
		expect(() => sourcesDir({ ITER_SOURCES_DIR: link }, repo)).toThrow(/dentro del repo/);
	});

	it("accepts a folder outside the repo", () => {
		const outside = temp();
		expect(sourcesDir({ ITER_SOURCES_DIR: outside }, temp())).toBeTruthy();
	});
});

describe("pdfPath", () => {
	it("only accepts a file name inside the folder", () => {
		const sources = temp();
		writeFileSync(join(sources, "CIS_01.pdf"), "");
		expect(pdfPath(sources, "CIS_01.pdf")).toBe(join(sources, "CIS_01.pdf"));
		expect(() => pdfPath(sources, "../CIS_01.pdf")).toThrow(/sin ruta/);
		expect(() => pdfPath(sources, "otro.pdf")).toThrow(/No está/);
	});
});

describe("checkReplace", () => {
	it("refuses an existing unit without --replace and explains how", () => {
		const moduleDir = temp();
		mkdirSync(join(moduleDir, "01-la-dinamica-social"));
		expect(() => checkReplace(moduleDir, 1, false)).toThrow(/--replace/);
		expect(checkReplace(moduleDir, 1, true)).toContain("01-la-dinamica-social");
		expect(checkReplace(moduleDir, 2, false)).toBeNull();
	});
});
