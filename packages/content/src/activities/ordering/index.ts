import { z } from "zod";
import type { ActivityProblem, ActivityType } from "../contract";
import { sameText, shuffle } from "../shuffle";

const orderingSchema = z.strictObject({
	instruction: z.string().min(1),
	items: z.array(z.string().min(1)).min(3).max(6),
	explanation: z.string().min(1),
});

/** Data of an `ordering` activity: an instruction, 3 to 6 items in their right order and one explanation. */
export type OrderingData = z.infer<typeof orderingSchema>;

/**
 * What an ordering shows before it is answered: the items shuffled, never in the right order, as bare texts. The index
 * of an item in the data is its right place, so it never reaches the browser (design.md of activity-types-more,
 * decision 3).
 */
export type OrderingPrompt = { instruction: string; items: string[] };

/** An answer to an ordering: the texts of the items in the order the person left them. */
export type OrderingAnswer = { order: string[] };

/** A corrected ordering: each place with what was put there and what goes there, and the explanation. */
export type OrderingFeedback = {
	positions: { chosen: string; expected: string; correct: boolean }[];
	explanation: string;
};

function validate(data: OrderingData): ActivityProblem[] {
	const problems: ActivityProblem[] = [];
	data.items.forEach((item, i) => {
		const first = data.items.findIndex((other) => sameText(other, item));
		if (first < i)
			problems.push({ field: `items.${i}`, message: `repite el texto del elemento ${first + 1}` });
	});
	return problems;
}

function prompt(data: OrderingData, random: () => number): OrderingPrompt {
	let items = shuffle(data.items, random);
	// A shuffle that lands on the right order would give the answer away: move it one place
	if (items.every((item, i) => item === data.items[i])) items = [...items.slice(1), items[0] as string];
	return { instruction: data.instruction, items };
}

function answer(data: OrderingData): z.ZodType<OrderingAnswer> {
	const expected = [...data.items].sort();
	return z.strictObject({
		order: z
			.array(z.string())
			.refine(
				(order) =>
					order.length === expected.length &&
					[...order].sort().every((item, i) => item === expected[i]),
				"el orden tiene que llevar cada elemento una vez",
			),
	});
}

function grade(data: OrderingData, { order }: OrderingAnswer) {
	const positions = data.items.map((expected, i) => {
		const chosen = order[i] ?? "";
		return { chosen, expected, correct: chosen === expected };
	});
	return {
		correct: positions.every((p) => p.correct),
		feedback: { positions, explanation: data.explanation },
	};
}

const generation = `Escribe una actividad de ordenar sobre el concepto.
- Úsala solo si el material establece una secuencia real: fases, etapas, pasos de un proceso o un orden en el tiempo. Si el material solo enumera elementos sin orden, no la uses.
- Una instrucción breve que diga qué se ordena y con qué criterio.
- Entre 3 y 6 elementos, sin repetir, escritos en "items" en su orden correcto.
- Tiene que haber un solo orden correcto según el material.
- Una explicación breve de por qué va ese orden, según el material.
- No copies ni parafrasees de cerca las autoevaluaciones del material.`;

const rubric = `Aprueba el ordenar solo si se cumple todo:
1. El material establece ese orden, y no solo enumera los elementos.
2. Hay un solo orden correcto según el material.
3. Los elementos evalúan el concepto del que cuelgan.
4. No copia literalmente una autoevaluación del material.
5. La explicación es correcta según el material.
Si algo falla, recházalo y di qué falla en los motivos.`;

/** The `ordering` activity type: items to put in their right order. */
export const orderingActivity: ActivityType<OrderingData, OrderingAnswer, OrderingPrompt, OrderingFeedback> =
	{
		id: "ordering",
		name: "ordenar",
		schema: orderingSchema,
		generation,
		validate,
		rubric,
		prompt,
		answer,
		grade,
	};
