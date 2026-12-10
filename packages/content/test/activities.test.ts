import { describe, expect, it } from "vitest";
import {
	ACTIVITY_TYPES,
	activityType,
	type TestData,
	type TestFeedback,
	type TestPrompt,
	testActivity,
	validateActivityData,
} from "../src";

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
	it("gives every registered type all the pieces of the contract", () => {
		expect(ACTIVITY_TYPES.length).toBeGreaterThan(0);
		for (const type of ACTIVITY_TYPES) {
			expect(type.id, "id").toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(type.generation.trim(), `${type.id}: generation`).not.toBe("");
			expect(type.rubric.trim(), `${type.id}: rubric`).not.toBe("");
			expect(typeof type.check, `${type.id}: check`).toBe("function");
			expect(type.jsonSchema, `${type.id}: jsonSchema`).toMatchObject({ type: "object" });
			expect(typeof type.prompt, `${type.id}: prompt`).toBe("function");
			expect(typeof type.checkAnswer, `${type.id}: checkAnswer`).toBe("function");
			expect(typeof type.grade, `${type.id}: grade`).toBe("function");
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

describe("answering a test", () => {
	const test = activityType("test");
	if (!test) throw new Error("test is not registered");
	const twoCorrect = withOptions([
		{ ...valid.options[0], correct: true },
		{ ...valid.options[1], correct: true },
		{ ...valid.options[2], correct: false },
	] as TestData["options"]);

	/** A fixed sequence for `random`, so the shuffle is predictable. */
	const sequence = (...values: number[]) => {
		let i = 0;
		return () => values[i++ % values.length] as number;
	};

	it("shows the question and options without the solution", () => {
		const prompt = test.prompt(valid, Math.random);
		expect(prompt).toMatchObject({ question: valid.question, multiple: false });
		const json = JSON.stringify(prompt);
		expect(json).not.toContain("correct");
		expect(json).not.toContain("explanation");
		for (const o of valid.options) expect(json).not.toContain(o.explanation);
	});

	it("says when several options are correct", () => {
		expect(test.prompt(twoCorrect, Math.random)).toMatchObject({ multiple: true });
	});

	it("shuffles the options and keeps their index in the data as id", () => {
		// Fisher-Yates on 3 items: i=2 takes j=floor(0*3)=0, i=1 takes j=floor(0.99*2)=1.
		const prompt = test.prompt(valid, sequence(0, 0.99)) as TestPrompt;
		expect(prompt.options.map((o) => o.id)).toEqual([2, 1, 0]);
		for (const o of prompt.options) expect(o.text).toBe(valid.options[o.id]?.text);
	});

	it("shows every option once, whatever the shuffle", () => {
		for (let run = 0; run < 20; run++) {
			const ids = (test.prompt(valid, Math.random) as TestPrompt).options.map((o) => o.id);
			expect([...ids].sort()).toEqual([0, 1, 2]);
		}
	});

	it("names every corrected option by its id", () => {
		const { feedback } = test.grade(valid, { selected: [2] }) as { feedback: TestFeedback };
		expect(feedback.options.map((o) => o.id)).toEqual([0, 1, 2]);
		expect(feedback.options.find((o) => o.id === 2)).toMatchObject({ selected: true });
	});

	it("is right only with exactly the correct options", () => {
		expect(test.grade(valid, { selected: [0] }).correct).toBe(true);
		expect(test.grade(valid, { selected: [1] }).correct).toBe(false);
		expect(test.grade(twoCorrect, { selected: [1, 0] }).correct).toBe(true);
		expect(test.grade(twoCorrect, { selected: [0, 1, 2] }).correct).toBe(false);
	});

	it("counts a partial answer as wrong and shows every correct option and every explanation", () => {
		const graded = test.grade(twoCorrect, { selected: [0] });
		expect(graded.correct).toBe(false);
		expect(graded.feedback).toEqual({
			options: twoCorrect.options.map((o, i) => ({ id: i, ...o, selected: i === 0 })),
		});
	});

	it.each([
		["an option the test does not have", valid, { selected: [3] }],
		["a negative index", valid, { selected: [-1] }],
		["no option", valid, { selected: [] }],
		["the same option twice", twoCorrect, { selected: [0, 0] }],
		["two options in a test with one correct", valid, { selected: [0, 1] }],
		["something that is not an answer", valid, { chosen: [0] }],
	])("rejects %s", (_, data, answer) => {
		const checked = test.checkAnswer(data, answer);
		expect(checked.ok).toBe(false);
		if (!checked.ok) expect(checked.problems.length).toBeGreaterThan(0);
	});

	it("accepts several options when several are correct", () => {
		expect(test.checkAnswer(twoCorrect, { selected: [0, 2] })).toEqual({
			ok: true,
			answer: { selected: [0, 2] },
		});
	});

	it("refuses to grade data that is not a valid test", () => {
		expect(() => test.grade({ question: "x" }, { selected: [0] })).toThrow();
	});
});
