import { describe, expect, it } from "vitest";
import { loadContent, publishedContent } from "../src";
import { edit, unitFile, validCopy } from "./helpers";

const ids = (items: readonly { id: string }[]) => items.map((i) => i.id);

describe("publishedContent", () => {
	it("publishes what is reviewed, with its course, module and unit", () => {
		const published = publishedContent(loadContent(validCopy()).content);
		expect(ids(published.courses)).toEqual(["curso-demo"]);
		expect(ids(published.units)).toEqual(["mod-01"]);
		expect(ids(published.sections)).toEqual(["mod-01/1.1", "mod-01/1"]);
		expect(ids(published.activities)).toEqual(["mod-01/socializacion/test-1"]);
	});

	it("never publishes a draft concept, nor its activities", () => {
		const root = validCopy();
		edit(
			unitFile(root, "concepts/socializacion.yaml"),
			"status: reviewed\nsource:\n    file: MOD_01.pdf\n    page: 3",
			"status: draft\nsource:\n    file: MOD_01.pdf\n    page: 3",
		);
		const published = publishedContent(loadContent(root).content);
		expect(published.concepts).toEqual([]);
		expect(published.activities).toEqual([]);
	});

	it("does not publish a subsection whose parent is a draft", () => {
		const root = validCopy();
		edit(unitFile(root, "sections/1-primero.md"), "status: reviewed", "status: draft");
		const published = publishedContent(loadContent(root).content);
		expect(published.sections).toEqual([]);
		expect(published.concepts).toEqual([]);
		expect(published.units).toEqual([]);
		expect(published.courses).toEqual([]);
	});
});
