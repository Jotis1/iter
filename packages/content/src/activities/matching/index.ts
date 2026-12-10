import { z } from "zod";
import type { ActivityProblem, ActivityType } from "../contract";
import { sameText, shuffle } from "../shuffle";

const matchingSchema = z.strictObject({
	instruction: z.string().min(1),
	pairs: z
		.array(z.strictObject({ left: z.string().min(1), right: z.string().min(1) }))
		.min(3)
		.max(6),
	explanation: z.string().min(1),
});

/** Data of a `matching` activity: an instruction, 3 to 6 pairs and one explanation. */
export type MatchingData = z.infer<typeof matchingSchema>;

/**
 * What a matching shows before it is answered: the left side with its index in the data as `id`, and the right side as
 * bare texts. Both are shuffled on their own: the index of a right item would say which left it goes with, so the
 * answer names it by its text (design.md of activity-types-more, decision 3).
 */
export type MatchingPrompt = { instruction: string; left: { id: number; text: string }[]; right: string[] };

/** An answer to a matching: for each left item, by its id, the text of the right one chosen for it. */
export type MatchingAnswer = { matches: { left: number; right: string }[] };

/** A corrected matching: every pair in the data's order, with what was chosen for it, and the explanation. */
export type MatchingFeedback = {
	pairs: { id: number; left: string; right: string; chosen: string; correct: boolean }[];
	explanation: string;
};

function validate(data: MatchingData): ActivityProblem[] {
	const problems: ActivityProblem[] = [];
	for (const side of ["left", "right"] as const)
		data.pairs.forEach((pair, i) => {
			const first = data.pairs.findIndex((p) => sameText(p[side], pair[side]));
			if (first < i)
				problems.push({
					field: `pairs.${i}.${side}`,
					message: `repite el texto de la pareja ${first + 1}`,
				});
		});
	return problems;
}

function answer(data: MatchingData): z.ZodType<MatchingAnswer> {
	const count = data.pairs.length;
	const rights = new Set(data.pairs.map((p) => p.right));
	return z.strictObject({
		matches: z
			.array(
				z.strictObject({
					left: z
						.number()
						.int()
						.min(0)
						.max(count - 1, `el emparejar solo tiene ${count} parejas`),
					right: z.string().refine((r) => rights.has(r), "ese texto no está a la derecha"),
				}),
			)
			.length(count, "cada elemento de la izquierda necesita su pareja")
			.refine(
				(m) => new Set(m.map((x) => x.left)).size === m.length,
				"un elemento de la izquierda sale dos veces",
			),
	});
}

function grade(data: MatchingData, { matches }: MatchingAnswer) {
	const pairs = data.pairs.map((p, id) => {
		const chosen = matches.find((m) => m.left === id)?.right ?? "";
		return { id, left: p.left, right: p.right, chosen, correct: chosen === p.right };
	});
	return { correct: pairs.every((p) => p.correct), feedback: { pairs, explanation: data.explanation } };
}

const generation = `Escribe una actividad de emparejar sobre el concepto.
- Úsala solo si el material da varias parejas claras: términos y definiciones, autores e ideas, causas y efectos, ejemplos y categorías.
- Una instrucción breve que diga qué se relaciona con qué.
- Entre 3 y 6 parejas, sin textos repetidos en cada lado.
- Cada elemento de la izquierda encaja con un solo elemento de la derecha según el material: ninguno puede valer para dos.
- Una explicación breve de la idea que une las parejas, según el material.
- No copies ni parafrasees de cerca las autoevaluaciones del material.`;

const rubric = `Aprueba el emparejar solo si se cumple todo:
1. Cada pareja es correcta según el material.
2. Ningún elemento de la izquierda encaja también con otro de la derecha según el material.
3. Las parejas evalúan el concepto del que cuelgan.
4. No copia literalmente una autoevaluación del material.
5. La explicación es correcta según el material.
Si algo falla, recházalo y di qué falla en los motivos.`;

/** The `matching` activity type: pairs to put together, choosing the right item for each left one. */
export const matchingActivity: ActivityType<MatchingData, MatchingAnswer, MatchingPrompt, MatchingFeedback> =
	{
		id: "matching",
		name: "emparejar",
		schema: matchingSchema,
		generation,
		validate,
		rubric,
		prompt: (data, random) => ({
			instruction: data.instruction,
			left: shuffle(
				data.pairs.map((p, id) => ({ id, text: p.left })),
				random,
			),
			right: shuffle(
				data.pairs.map((p) => p.right),
				random,
			),
		}),
		answer,
		grade,
	};
