import { z } from "zod";
import type { ActivityProblem, ActivityType } from "../contract";

const optionSchema = z.strictObject({
	text: z.string().min(1),
	correct: z.boolean(),
	explanation: z.string().min(1),
});

const testSchema = z.strictObject({
	question: z.string().min(1),
	options: z.array(optionSchema).min(3).max(5),
});

/** Data of a `test` activity: a question with 3 to 5 options, one or more of them correct, each with its explanation. */
export type TestData = z.infer<typeof testSchema>;

/**
 * What a test shows before it is answered, with the options shuffled: each keeps as `id` its index in the data, which
 * an answer uses. No option says whether it is correct, and none brings its explanation.
 */
export type TestPrompt = { question: string; options: { id: number; text: string }[]; multiple: boolean };

/** An answer to a test: the ids (indexes in the data) of the marked options. */
export type TestAnswer = { selected: number[] };

/** A corrected test: every option, by its id, with whether it is correct, whether it was marked and its explanation. */
export type TestFeedback = {
	options: { id: number; text: string; correct: boolean; selected: boolean; explanation: string }[];
};

const correctCount = (data: TestData) => data.options.filter((o) => o.correct).length;

/** Fisher-Yates over a copy, with `random` returning numbers in [0, 1). */
function shuffle<T>(items: readonly T[], random: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j] as T, out[i] as T];
	}
	return out;
}

function prompt(data: TestData, random: () => number): TestPrompt {
	return {
		question: data.question,
		options: shuffle(
			data.options.map((o, id) => ({ id, text: o.text })),
			random,
		),
		multiple: correctCount(data) > 1,
	};
}

function answer(data: TestData): z.ZodType<TestAnswer> {
	const count = data.options.length;
	const single = correctCount(data) === 1;
	return z.strictObject({
		selected: z
			.array(
				z
					.number()
					.int()
					.min(0)
					.max(count - 1, `el test solo tiene ${count} opciones`),
			)
			.min(1, "no hay ninguna opción marcada")
			.refine((s) => new Set(s).size === s.length, "una opción está marcada dos veces")
			.refine((s) => !single || s.length === 1, "este test tiene una sola opción correcta"),
	});
}

function grade(data: TestData, { selected }: TestAnswer) {
	const marked = new Set(selected);
	const options = data.options.map((o, i) => ({
		id: i,
		text: o.text,
		correct: o.correct,
		selected: marked.has(i),
		explanation: o.explanation,
	}));
	return { correct: options.every((o) => o.correct === o.selected), feedback: { options } };
}

function validate(data: TestData): ActivityProblem[] {
	const problems: ActivityProblem[] = [];
	if (!data.options.some((o) => o.correct))
		problems.push({ field: "options", message: "ninguna opción está marcada como correcta" });
	const seen = new Map<string, number>();
	data.options.forEach((option, i) => {
		const key = option.text.trim().toLowerCase();
		const first = seen.get(key);
		if (first === undefined) seen.set(key, i);
		else
			problems.push({
				field: `options.${i}.text`,
				message: `repite el texto de la opción ${first + 1}`,
			});
	});
	return problems;
}

const generation = `Escribe preguntas de tipo test sobre el concepto.
- Una pregunta clara, que se pueda responder sin tener el texto de la lección delante.
- Entre 3 y 5 opciones. Una o varias correctas; marca cada una con "correct".
- Cada opción lleva una explicación breve de por qué es correcta o no, según el material.
- Las incorrectas tienen que ser plausibles para quien no domina el concepto, pero claramente falsas según el material.
- La pregunta evalúa el concepto del que cuelga, no un detalle suelto del texto.
- No copies ni parafrasees de cerca las autoevaluaciones del material: úsalas solo como referencia de nivel.`;

const rubric = `Aprueba el test solo si se cumple todo:
1. Cada opción marcada como correcta lo es según el material.
2. Cada opción incorrecta es plausible y a la vez claramente falsa según el material.
3. La pregunta evalúa el concepto del que cuelga.
4. Ni la pregunta ni las opciones copian literalmente una autoevaluación del material.
5. Las explicaciones son correctas según el material.
Si algo falla, recházalo y di qué falla en los motivos.`;

/** The `test` activity type: a multiple-choice question with one or more correct options. */
export const testActivity: ActivityType<TestData, TestAnswer, TestPrompt, TestFeedback> = {
	id: "test",
	name: "test",
	schema: testSchema,
	generation,
	validate,
	rubric,
	prompt,
	answer,
	grade,
};
