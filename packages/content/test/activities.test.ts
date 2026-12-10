import { describe, expect, it } from "vitest";
import { ACTIVITY_TYPES, type TestData, testActivity, validateActivityData } from "../src";

const valid: TestData = {
	question: "¿Qué es la socialización?",
	options: [
		{ text: "La integración en un grupo", correct: true, explanation: "Lo dice el material." },
		{ text: "El crecimiento físico", correct: false, explanation: "Eso es el crecimiento." },
		{ text: "Un trastorno", correct: false, explanation: "No tiene que ver." },
	],
};

const withOptions = (options: TestData["options"]) => ({ ...valid, options });

describe("activity type registry", () => {
	it("gives every registered type the four pieces of the contract", () => {
		expect(ACTIVITY_TYPES.length).toBeGreaterThan(0);
		for (const type of ACTIVITY_TYPES) {
			expect(type.id, "id").toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(type.generation.trim(), `${type.id}: generation`).not.toBe("");
			expect(type.rubric.trim(), `${type.id}: rubric`).not.toBe("");
			expect(typeof type.check, `${type.id}: check`).toBe("function");
			expect(type.jsonSchema, `${type.id}: jsonSchema`).toMatchObject({ type: "object" });
		}
	});

	it("does not register two types with the same id", () => {
		const ids = ACTIVITY_TYPES.map((t) => t.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("names the type when it is not registered", () => {
		expect(validateActivityData("crucigrama", valid)).toEqual([
			{ field: "type", message: expect.stringContaining("crucigrama") },
		]);
	});
});

describe("test", () => {
	it("accepts a question with 3 options and one correct", () => {
		expect(validateActivityData("test", valid)).toEqual([]);
	});

	it("accepts several correct options", () => {
		const options = valid.options.map((o) => ({ ...o, correct: true }));
		expect(validateActivityData("test", withOptions(options))).toEqual([]);
	});

	it("fails without a correct option", () => {
		const options = valid.options.map((o) => ({ ...o, correct: false }));
		expect(validateActivityData("test", withOptions(options))).toEqual([
			{ field: "data.options", message: expect.stringContaining("correcta") },
		]);
	});

	it("fails with two options with the same text", () => {
		const options = [...valid.options];
		options[2] = {
			...valid.options[2],
			text: " la integración en un grupo ",
		} as TestData["options"][number];
		expect(validateActivityData("test", withOptions(options))).toEqual([
			{ field: "data.options.2.text", message: expect.stringContaining("opción 1") },
		]);
	});

	it("names the option without an explanation", () => {
		const options = [...valid.options];
		options[1] = { ...valid.options[1], explanation: "" } as TestData["options"][number];
		expect(validateActivityData("test", withOptions(options))).toEqual([
			{ field: "data.options.1.explanation", message: expect.any(String) },
		]);
	});

	it("needs between 3 and 5 options", () => {
		expect(validateActivityData("test", withOptions(valid.options.slice(0, 2)))).toEqual([
			expect.objectContaining({ field: "data.options" }),
		]);
		const six = [...valid.options, ...valid.options].map((o, i) => ({ ...o, text: `${o.text} ${i}` }));
		expect(validateActivityData("test", withOptions(six))).toEqual([
			expect.objectContaining({ field: "data.options" }),
		]);
	});

	it("asks the verifier to check what the spec lists", () => {
		expect(testActivity.rubric).toMatch(/correcta/);
		expect(testActivity.rubric).toMatch(/plausible/);
		expect(testActivity.rubric).toMatch(/concepto/);
		expect(testActivity.rubric).toMatch(/autoevaluaci/);
	});
});
