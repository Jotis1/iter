import { z } from "zod";
import type { ActivityProblem, ActivityType, Grade } from "./contract";
import { gapsActivity } from "./gaps";
import { matchingActivity } from "./matching";
import { orderingActivity } from "./ordering";
import { testActivity } from "./test";
import { trueFalseActivity } from "./true-false";

/** The answer of a registered type once checked: the parsed answer, or the problems that make it invalid. */
export type CheckedAnswer = { ok: true; answer: unknown } | { ok: false; problems: ActivityProblem[] };

/**
 * A registered type: its contract with its types erased. Every function that takes `data` parses it with the type's
 * schema first and throws if it is not valid: published content always is, since loading refuses anything else.
 */
export type RegisteredActivityType = Pick<ActivityType<unknown>, "id" | "name" | "generation" | "rubric"> & {
	/** JSON Schema of the type's data, for the model that generates it. */
	jsonSchema: Record<string, unknown>;
	/** Checks `data` against the type: schema first, then the type's own rules. */
	check: (data: unknown) => ActivityProblem[];
	/** What is shown before answering, without the solution. */
	prompt: (data: unknown, random: () => number) => unknown;
	/** Checks an answer against the activity's answer schema. */
	checkAnswer: (data: unknown, answer: unknown) => CheckedAnswer;
	/** Grades an answer that `checkAnswer` accepted. */
	grade: (data: unknown, answer: unknown) => Grade;
};

function register<Data, Answer, Prompt, Graded>(
	type: ActivityType<Data, Answer, Prompt, Graded>,
): RegisteredActivityType {
	const parse = (data: unknown): Data => type.schema.parse(data);
	return {
		id: type.id,
		name: type.name,
		generation: type.generation,
		rubric: type.rubric,
		jsonSchema: z.toJSONSchema(type.schema) as Record<string, unknown>,
		check(data) {
			const parsed = type.schema.safeParse(data);
			if (!parsed.success) return issues(parsed.error);
			return type.validate(parsed.data);
		},
		prompt: (data, random) => type.prompt(parse(data), random),
		checkAnswer(data, answer) {
			const parsed = type.answer(parse(data)).safeParse(answer);
			return parsed.success
				? { ok: true, answer: parsed.data }
				: { ok: false, problems: issues(parsed.error) };
		},
		grade(data, answer) {
			const parsed = parse(data);
			return type.grade(parsed, type.answer(parsed).parse(answer));
		},
	};
}

function issues(error: z.ZodError): ActivityProblem[] {
	return error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
}

/**
 * The only place where activity types are registered. Adding a type is creating its folder, adding it here and giving
 * it its component in the app; the content model, the pipeline, the loading and the progress do not change.
 */
export const ACTIVITY_TYPES: readonly RegisteredActivityType[] = [
	register(testActivity),
	register(trueFalseActivity),
	register(matchingActivity),
	register(orderingActivity),
	register(gapsActivity),
];

/** The registered activity type with that id, or `undefined`. */
export function activityType(id: string): RegisteredActivityType | undefined {
	return ACTIVITY_TYPES.find((t) => t.id === id);
}

/**
 * Checks an activity's `data` against its type. Each problem's field starts at `data`; an unknown type is a problem
 * of the `type` field.
 */
export function validateActivityData(type: string, data: unknown): ActivityProblem[] {
	const t = activityType(type);
	if (!t) return [{ field: "type", message: `el tipo «${type}» no está registrado` }];
	return t.check(data).map((p) => ({ field: p.field ? `data.${p.field}` : "data", message: p.message }));
}

export type { ActivityProblem, ActivityType, Grade } from "./contract";
export type { GapsAnswer, GapsData, GapsFeedback, GapsPrompt } from "./gaps";
export { gapsActivity } from "./gaps";
export type { MatchingAnswer, MatchingData, MatchingFeedback, MatchingPrompt } from "./matching";
export { matchingActivity } from "./matching";
export type { OrderingAnswer, OrderingData, OrderingFeedback, OrderingPrompt } from "./ordering";
export { orderingActivity } from "./ordering";
export type { TestAnswer, TestData, TestFeedback, TestPrompt } from "./test";
export { testActivity } from "./test";
export type { TrueFalseAnswer, TrueFalseData, TrueFalseFeedback, TrueFalsePrompt } from "./true-false";
export { trueFalseActivity } from "./true-false";
