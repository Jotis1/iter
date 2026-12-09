import { describe, expect, it } from "vitest";
import { jsonSchemaOf, plainTypography, sectionAnswer, structureAnswer } from "../src/prompts";

describe("jsonSchemaOf", () => {
	it("leaves out `$schema`, which claude -p rejects", () => {
		expect(JSON.stringify(jsonSchemaOf(structureAnswer))).not.toContain("$schema");
		expect(JSON.stringify(jsonSchemaOf(sectionAnswer))).not.toContain("$schema");
	});

	it("types each activity with the schema of its registered type", () => {
		const json = JSON.stringify(jsonSchemaOf(sectionAnswer));
		expect(json).toContain('"const":"test"');
		expect(json).toContain('"minItems":3');
	});
});

describe("plainTypography", () => {
	it("changes dashes and middle dots in every string to hyphens (LNG-005)", () => {
		const [em, en, dot] = [0x2014, 0x2013, 0xb7].map((c) => String.fromCodePoint(c));
		expect(plainTypography({ a: [`x${em}y`, `1${en}2`], b: `l${dot}l`, n: 3 })).toEqual({
			a: ["x-y", "1-2"],
			b: "l-l",
			n: 3,
		});
	});
});
