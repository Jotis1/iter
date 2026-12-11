import { z } from "zod";
import type { ActivityProblem, ActivityType } from "../contract";
import { sameText, shuffle } from "../shuffle";

const gapsSchema = z.strictObject({
	text: z.string().min(1),
	gaps: z.array(z.string().min(1)).min(1).max(3),
	distractors: z.array(z.string().min(1)).min(2).max(3),
	explanation: z.string().min(1),
});

/**
 * Data of a `gaps` activity: a short text with numbered gaps (`{{1}}`, `{{2}}`...), the word of each gap in `gaps`, the
 * distractors and one explanation. The bank is the gaps' words and the distractors together.
 */
export type GapsData = z.infer<typeof gapsSchema>;

/**
 * What a gaps activity shows before it is answered: the text cut at its gaps, each gap by its index in `gaps`, and the
 * shared bank shuffled, as bare texts: a bank position would say which words are right (design.md of
 * activity-types-more, decision 3).
 */
export type GapsPrompt = { segments: (string | { gap: number })[]; bank: string[] };

/** An answer to a gaps activity: the bank word chosen for each gap, in the gaps' order. */
export type GapsAnswer = { filled: string[] };

/** A corrected gaps activity: each gap with the word chosen and the right one, and the explanation. */
export type GapsFeedback = {
	gaps: { chosen: string; expected: string; correct: boolean }[];
	explanation: string;
};

const MARKER = /\{\{(\d+)\}\}/g;

function validate(data: GapsData): ActivityProblem[] {
	const problems: ActivityProblem[] = [];
	const marked = [...data.text.matchAll(MARKER)].map((m) => Number(m[1]));
	data.gaps.forEach((_, i) => {
		const times = marked.filter((n) => n === i + 1).length;
		if (times === 0)
			problems.push({ field: `gaps.${i}`, message: `el texto no tiene el hueco {{${i + 1}}}` });
		if (times > 1)
			problems.push({
				field: "text",
				message: `el hueco {{${i + 1}}} sale ${times} veces en el texto`,
			});
	});
	for (const n of new Set(marked))
		if (n < 1 || n > data.gaps.length)
			problems.push({ field: "text", message: `el hueco {{${n}}} no tiene palabra en «gaps»` });
	const bank = [...data.gaps.map((w, i) => ({ w, field: `gaps.${i}` }))].concat(
		data.distractors.map((w, i) => ({ w, field: `distractors.${i}` })),
	);
	bank.forEach(({ w, field }, i) => {
		const first = bank.findIndex((other) => sameText(other.w, w));
		if (first < i) problems.push({ field, message: `repite «${bank[first]?.w}» del banco de palabras` });
	});
	return problems;
}

function segments(text: string): GapsPrompt["segments"] {
	const out: GapsPrompt["segments"] = [];
	let last = 0;
	for (const m of text.matchAll(MARKER)) {
		if (m.index > last) out.push(text.slice(last, m.index));
		out.push({ gap: Number(m[1]) - 1 });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push(text.slice(last));
	return out;
}

function answer(data: GapsData): z.ZodType<GapsAnswer> {
	const bank = new Set([...data.gaps, ...data.distractors]);
	return z.strictObject({
		filled: z
			.array(z.string().refine((w) => bank.has(w), "esa palabra no está en el banco"))
			.length(data.gaps.length, "cada hueco necesita su palabra"),
	});
}

function grade(data: GapsData, { filled }: GapsAnswer) {
	const gaps = data.gaps.map((expected, i) => {
		const chosen = filled[i] ?? "";
		return { chosen, expected, correct: chosen === expected };
	});
	return { correct: gaps.every((g) => g.correct), feedback: { gaps, explanation: data.explanation } };
}

const generation = `Escribe una actividad de completar huecos sobre el concepto.
- Un texto corto, de una o dos frases, con tus palabras y no copiado del material, con entre 1 y 3 huecos marcados {{1}}, {{2}} y {{3}}, cada uno una sola vez.
- En "gaps", la palabra o expresión breve que va en cada hueco, en el orden de los números.
- En "distractors", 2 o 3 palabras o expresiones del mismo tipo que las correctas, plausibles pero que no encajan en ningún hueco según el material. Cada hueco tiene al menos un distractor del mismo género y número que su palabra, para que la gramática no delate la respuesta.
- Ninguna palabra se repite entre "gaps" y "distractors".
- Los huecos van en lo que el concepto enseña, no en palabras de relleno.
- Una explicación breve de por qué van esas palabras, según el material.
- No copies ni parafrasees de cerca las autoevaluaciones del material.`;

const rubric = `Aprueba el completar huecos solo si se cumple todo:
1. Cada palabra de "gaps" es la correcta para su hueco según el material.
2. Ningún distractor completa también un hueco con una frase igual de correcta según el material.
3. Los distractores son plausibles para quien no domina el concepto, y la gramática (género y número) no delata la palabra de ningún hueco.
4. El texto no copia literalmente el material ni una autoevaluación.
5. La explicación es correcta según el material.
Si algo falla, recházalo y di qué falla en los motivos.`;

/** The `gaps` activity type: a short text whose gaps are filled from a shared bank of words. */
export const gapsActivity: ActivityType<GapsData, GapsAnswer, GapsPrompt, GapsFeedback> = {
	id: "gaps",
	name: "completar huecos",
	schema: gapsSchema,
	generation,
	validate,
	rubric,
	prompt: (data, random) => ({
		segments: segments(data.text),
		bank: shuffle([...data.gaps, ...data.distractors], random),
	}),
	answer,
	grade,
};
