// What the reader gives the component of an activity type (specs/activity-types, «Contrato de un tipo de actividad»).
// The data never reaches the component: only what the type's `prompt` lets through, and the correction once answered.

/** A correction: whether the answer was right and what the type shows about it. */
export type ActivityResult = { correct: boolean; feedback: unknown };

/** The props of the component of an activity type. `labels` are its texts, from the catalogue. */
export type ActivityViewProps<Labels> = {
	activityId: string;
	/** «Pregunta 2 de 8», already written. */
	position: string;
	/** What the type's `prompt` gives: never the solution. */
	prompt: unknown;
	/** The correction of the last answer of the person, or `null` if they have not answered. */
	result: ActivityResult | null;
	labels: Labels;
};
