import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { conceptFile, sectionFile, slug } from "../src";
import { splitFrontmatter } from "../src/internal/frontmatter";
import { unitFile, validCopy } from "./helpers";

describe("content files", () => {
	it("writes a concept exactly as the fixture, which Biome keeps as is", () => {
		const path = unitFile(validCopy(), "concepts/socializacion.yaml");
		const text = readFileSync(path, "utf8");
		expect(conceptFile(parse(text))).toBe(text);
	});

	it("writes a section exactly as the fixture", () => {
		const path = unitFile(validCopy(), "sections/1-primero.md");
		const text = readFileSync(path, "utf8");
		const split = splitFrontmatter(text);
		if (!split) throw new Error("no frontmatter");
		expect(sectionFile(parse(split.frontmatter), split.body)).toBe(text);
	});

	it("makes file names without accents or spaces", () => {
		expect(slug("La dinámica social: ¿qué es?")).toBe("la-dinamica-social-que-es");
	});
});
