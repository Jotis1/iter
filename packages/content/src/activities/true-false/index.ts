import { z } from "zod";
import type { ActivityType } from "../contract";

const trueFalseSchema = z.strictObject({
	statement: z.string().min(1),
	correct: z.boolean(),
	explanation: z.string().min(1),
});

/** Data of a `true-false` activity: a statement about the concept, whether it is true and why. */
export type TrueFalseData = z.infer<typeof trueFalseSchema>;

/** What a true-false shows before it is answered: only the statement. */
export type TrueFalsePrompt = { statement: string };

/** An answer to a true-false: whether the person says the statement is true. */
export type TrueFalseAnswer = { value: boolean };

/** A corrected true-false: what was chosen, whether the statement is true, and why. */
export type TrueFalseFeedback = { chosen: boolean; answer: boolean; explanation: string };

const generation = `Escribe una afirmación de verdadero o falso sobre el concepto.
- Una sola afirmación, clara, que se pueda juzgar sin tener el texto de la lección delante.
- Marca en "correct" si es verdadera según el material.
- Si es falsa, que lo sea claramente según el material, no por cambiar un matiz o una palabra secundaria.
- La explicación dice por qué es verdadera o falsa, según el material.
- La afirmación evalúa el concepto del que cuelga, no un detalle suelto del texto.
- No copies ni parafrasees de cerca las autoevaluaciones del material.`;

const rubric = `Aprueba el verdadero o falso solo si se cumple todo:
1. El valor de verdad ("correct") es el que dice el material.
2. Si es falsa, lo es claramente según el material, y no solo por un matiz o una palabra secundaria.
3. La afirmación evalúa el concepto del que cuelga.
4. No copia literalmente una autoevaluación del material.
5. La explicación es correcta según el material.
Si algo falla, recházalo y di qué falla en los motivos.`;

/** The `true-false` activity type: a statement to judge as true or false. */
export const trueFalseActivity: ActivityType<
	TrueFalseData,
	TrueFalseAnswer,
	TrueFalsePrompt,
	TrueFalseFeedback
> = {
	id: "true-false",
	name: "verdadero o falso",
	schema: trueFalseSchema,
	generation,
	validate: () => [],
	rubric,
	prompt: (data) => ({ statement: data.statement }),
	answer: () => z.strictObject({ value: z.boolean() }),
	grade: (data, { value }) => ({
		correct: value === data.correct,
		feedback: { chosen: value, answer: data.correct, explanation: data.explanation },
	}),
};
