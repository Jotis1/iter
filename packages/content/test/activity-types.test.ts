import { describe, expect, it } from "vitest";
import {
	activityType,
	type GapsData,
	type GapsFeedback,
	type GapsPrompt,
	gapsActivity,
	type MatchingData,
	type MatchingFeedback,
	type MatchingPrompt,
	matchingActivity,
	type OrderingData,
	type OrderingFeedback,
	type OrderingPrompt,
	orderingActivity,
	type TrueFalseData,
	trueFalseActivity,
	validateActivityData,
} from "../src";

// The four types of activity-types-more (specs/activity-types): data and validation, rubric, prompt without the
// solution, answers and grading.

const registered = (id: string) => {
	const t = activityType(id);
	if (!t) throw new Error(`${id} is not registered`);
	return t;
};

/** A fixed sequence for `random`, so a shuffle is predictable. */
const sequence = (...values: number[]) => {
	let i = 0;
	return () => values[i++ % values.length] as number;
};

const rejects = (id: string, data: unknown, answer: unknown) => {
	const checked = registered(id).checkAnswer(data, answer);
	expect(checked.ok).toBe(false);
	if (!checked.ok) expect(checked.problems.length).toBeGreaterThan(0);
};

describe("true-false", () => {
	const t = registered("true-false");
	const data: TrueFalseData = {
		statement: "Las actitudes son innatas.",
		correct: false,
		explanation: "El material dice que se aprenden.",
	};

	it("accepts a statement with its truth and explanation", () => {
		expect(validateActivityData("true-false", data)).toEqual([]);
	});

	it("names the field when the explanation is missing", () => {
		expect(validateActivityData("true-false", { ...data, explanation: "" })).toEqual([
			{ field: "data.explanation", message: expect.any(String) },
		]);
	});

	it("shows only the statement before answering", () => {
		expect(t.prompt(data, Math.random)).toEqual({ statement: data.statement });
	});

	it("counts «Verdadero» to a false statement as wrong and says it was false, and why", () => {
		expect(t.grade(data, { value: true })).toEqual({
			correct: false,
			feedback: { chosen: true, answer: false, explanation: data.explanation },
		});
		expect(t.grade(data, { value: false }).correct).toBe(true);
	});

	it.each([
		["no choice", {}],
		["a choice that is not a boolean", { value: "true" }],
	])("rejects %s", (_, answer) => rejects("true-false", data, answer));

	it("asks the verifier to check what the spec lists", () => {
		expect(trueFalseActivity.rubric).toMatch(/material/);
		expect(trueFalseActivity.rubric).toMatch(/matiz/);
		expect(trueFalseActivity.rubric).toMatch(/concepto/);
		expect(trueFalseActivity.rubric).toMatch(/autoevaluaci/);
	});
});

describe("matching", () => {
	const t = registered("matching");
	const data: MatchingData = {
		instruction: "Relaciona cada agente con su papel.",
		pairs: [
			{ left: "Familia", right: "Socialización primaria" },
			{ left: "Escuela", right: "Normas fuera de casa" },
			{ left: "Medios", right: "Modelos de conducta" },
		],
		explanation: "Cada agente socializa de una forma distinta.",
	};
	const right = (answers: string[]) => ({ matches: answers.map((r, left) => ({ left, right: r })) });

	it("accepts 3 pairs", () => {
		expect(validateActivityData("matching", data)).toEqual([]);
	});

	it("fails with 2 pairs", () => {
		expect(validateActivityData("matching", { ...data, pairs: data.pairs.slice(0, 2) })).toEqual([
			expect.objectContaining({ field: "data.pairs" }),
		]);
	});

	it("names the pair whose right side repeats another one", () => {
		const pairs = [...data.pairs];
		pairs[2] = { left: "Medios", right: " socialización PRIMARIA" };
		expect(validateActivityData("matching", { ...data, pairs })).toEqual([
			{ field: "data.pairs.2.right", message: expect.stringContaining("pareja 1") },
		]);
	});

	it("shuffles both sides on their own and does not say which goes with which", () => {
		const prompt = t.prompt(data, sequence(0, 0.99)) as MatchingPrompt;
		expect(prompt.left.map((l) => l.id)).toEqual([2, 1, 0]);
		for (const l of prompt.left) expect(l.text).toBe(data.pairs[l.id]?.left);
		expect([...prompt.right].sort()).toEqual(data.pairs.map((p) => p.right).sort());
		expect(prompt.right).toEqual([
			"Modelos de conducta",
			"Normas fuera de casa",
			"Socialización primaria",
		]);
		expect(JSON.stringify(prompt)).not.toContain(data.explanation);
	});

	it("is right only with every pair right", () => {
		expect(t.grade(data, right(data.pairs.map((p) => p.right))).correct).toBe(true);
	});

	it("counts one wrong pair as wrong, and shows the two right ones, the wrong one with its pair and the explanation", () => {
		const graded = t.grade(
			data,
			right(["Socialización primaria", "Modelos de conducta", "Normas fuera de casa"]),
		) as { correct: boolean; feedback: MatchingFeedback };
		expect(graded.correct).toBe(false);
		expect(graded.feedback.explanation).toBe(data.explanation);
		expect(graded.feedback.pairs.map((p) => p.correct)).toEqual([true, false, false]);
		expect(graded.feedback.pairs[1]).toMatchObject({
			chosen: "Modelos de conducta",
			right: "Normas fuera de casa",
		});
	});

	it("lets the same right item be chosen twice, which is simply wrong", () => {
		const answer = right(["Socialización primaria", "Socialización primaria", "Modelos de conducta"]);
		expect(t.checkAnswer(data, answer).ok).toBe(true);
		expect(t.grade(data, answer).correct).toBe(false);
	});

	it.each([
		["a left item missing", { matches: [{ left: 0, right: "Modelos de conducta" }] }],
		[
			"a left item twice",
			right(["Socialización primaria", "Normas fuera de casa", "Modelos de conducta"]).matches.map(
				(m) => ({
					...m,
					left: 0,
				}),
			),
		],
		[
			"a right text that is not there",
			right(["Socialización primaria", "Normas fuera de casa", "Otra cosa"]),
		],
	])("rejects %s", (_, answer) =>
		rejects("matching", data, Array.isArray(answer) ? { matches: answer } : answer),
	);

	it("asks the verifier to check what the spec lists", () => {
		expect(matchingActivity.rubric).toMatch(/pareja/);
		expect(matchingActivity.rubric).toMatch(/encaja también/);
		expect(matchingActivity.rubric).toMatch(/concepto/);
	});
});

describe("ordering", () => {
	const t = registered("ordering");
	const data: OrderingData = {
		instruction: "Ordena las fases del proceso.",
		items: ["Contacto", "Conflicto", "Acomodación", "Asimilación"],
		explanation: "Es el orden del ciclo de relaciones.",
	};

	it("accepts 4 items", () => {
		expect(validateActivityData("ordering", data)).toEqual([]);
	});

	it("names the item that repeats another one", () => {
		expect(
			validateActivityData("ordering", { ...data, items: ["Contacto", "Conflicto", " contacto"] }),
		).toEqual([{ field: "data.items.2", message: expect.stringContaining("elemento 1") }]);
	});

	it("never shows the items in the right order, even when the shuffle lands on it", () => {
		// Fisher-Yates with random always 0.99 picks j = i every time: the right order
		const prompt = t.prompt(data, () => 0.99) as OrderingPrompt;
		expect(prompt.items).not.toEqual(data.items);
		expect([...prompt.items].sort()).toEqual([...data.items].sort());
		for (let run = 0; run < 30; run++)
			expect((t.prompt(data, Math.random) as OrderingPrompt).items).not.toEqual(data.items);
	});

	it("does not bring the explanation before answering", () => {
		expect(JSON.stringify(t.prompt(data, Math.random))).not.toContain(data.explanation);
	});

	it("is right only with the whole order right", () => {
		expect(t.grade(data, { order: data.items }).correct).toBe(true);
	});

	it("marks each place of a wrong order and gives the right one", () => {
		const graded = t.grade(data, { order: ["Conflicto", "Contacto", "Acomodación", "Asimilación"] }) as {
			correct: boolean;
			feedback: OrderingFeedback;
		};
		expect(graded.correct).toBe(false);
		expect(graded.feedback.positions).toEqual([
			{ chosen: "Conflicto", expected: "Contacto", correct: false },
			{ chosen: "Contacto", expected: "Conflicto", correct: false },
			{ chosen: "Acomodación", expected: "Acomodación", correct: true },
			{ chosen: "Asimilación", expected: "Asimilación", correct: true },
		]);
	});

	it.each([
		["an order with 3 of the 4 items", { order: ["Contacto", "Conflicto", "Acomodación"] }],
		["an item twice", { order: ["Contacto", "Contacto", "Acomodación", "Asimilación"] }],
		["an item that is not there", { order: ["Contacto", "Conflicto", "Acomodación", "Otra"] }],
	])("rejects %s", (_, answer) => rejects("ordering", data, answer));

	it("asks the verifier to check what the spec lists", () => {
		expect(orderingActivity.rubric).toMatch(/establece ese orden/);
		expect(orderingActivity.rubric).toMatch(/un solo orden/);
		expect(orderingActivity.rubric).toMatch(/concepto/);
	});
});

describe("gaps", () => {
	const t = registered("gaps");
	const data: GapsData = {
		text: "La {{1}} es una forma aprendida de responder ante un {{2}}.",
		gaps: ["actitud", "objeto o idea"],
		distractors: ["instinto", "reflejo"],
		explanation: "El material define así la actitud.",
	};

	it("accepts a text with its gaps and distractors", () => {
		expect(validateActivityData("gaps", data)).toEqual([]);
	});

	it("names the gap the text does not mark", () => {
		expect(validateActivityData("gaps", { ...data, text: "La {{1}} es aprendida." })).toEqual([
			{ field: "data.gaps.1", message: expect.stringContaining("{{2}}") },
		]);
	});

	it("fails with a gap twice in the text or a gap without its word", () => {
		expect(validateActivityData("gaps", { ...data, text: "{{1}} y {{1}} ante un {{2}}." })).toEqual([
			{ field: "data.text", message: expect.stringContaining("2 veces") },
		]);
		expect(validateActivityData("gaps", { ...data, text: "{{1}} ante un {{2}} y {{3}}." })).toEqual([
			{ field: "data.text", message: expect.stringContaining("{{3}}") },
		]);
	});

	it("names the distractor that repeats a right word", () => {
		expect(validateActivityData("gaps", { ...data, distractors: ["instinto", "Actitud"] })).toEqual([
			{ field: "data.distractors.1", message: expect.stringContaining("actitud") },
		]);
	});

	it("cuts the text at its gaps and shuffles the bank, without saying which words are right", () => {
		const prompt = t.prompt(data, sequence(0)) as GapsPrompt;
		expect(prompt.segments).toEqual([
			"La ",
			{ gap: 0 },
			" es una forma aprendida de responder ante un ",
			{ gap: 1 },
			".",
		]);
		expect([...prompt.bank].sort()).toEqual([...data.gaps, ...data.distractors].sort());
		expect(prompt.bank).not.toEqual([...data.gaps, ...data.distractors]);
		expect(JSON.stringify(prompt)).not.toContain(data.explanation);
	});

	it("is right only with every gap right", () => {
		expect(t.grade(data, { filled: data.gaps }).correct).toBe(true);
	});

	it("counts one wrong gap as wrong, and shows the right one, the wrong one with its word and the explanation", () => {
		const graded = t.grade(data, { filled: ["actitud", "reflejo"] }) as {
			correct: boolean;
			feedback: GapsFeedback;
		};
		expect(graded.correct).toBe(false);
		expect(graded.feedback).toEqual({
			gaps: [
				{ chosen: "actitud", expected: "actitud", correct: true },
				{ chosen: "reflejo", expected: "objeto o idea", correct: false },
			],
			explanation: data.explanation,
		});
	});

	it.each([
		["a word that is not in the bank", { filled: ["actitud", "otra"] }],
		["a gap without a word", { filled: ["actitud"] }],
	])("rejects %s", (_, answer) => rejects("gaps", data, answer));

	it("asks the verifier to check what the spec lists", () => {
		expect(gapsActivity.rubric).toMatch(/correcta/);
		expect(gapsActivity.rubric).toMatch(/distractor/);
		expect(gapsActivity.rubric).toMatch(/plausibles/);
		expect(gapsActivity.rubric).toMatch(/copia/);
	});
});

describe("the new types in the ingest's schema", () => {
	it.each(["true-false", "matching", "ordering", "gaps"])("%s has a JSON Schema of its data", (id) => {
		expect(registered(id).jsonSchema).toMatchObject({ type: "object", additionalProperties: false });
	});
});
