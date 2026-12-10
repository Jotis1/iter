import { z } from "zod";
import type { ActivityProblem, ActivityType } from "./contract";
import { testActivity } from "./test";

/** A registered type: its contract, with its data type erased, and `check`, which parses and validates any data. */
export type RegisteredActivityType = Omit<ActivityType<unknown>, "schema" | "validate"> & {
	/** JSON Schema of the type's data, for the model that generates it. */
	jsonSchema: Record<string, unknown>;
	/** Checks `data` against the type: schema first, then the type's own rules. */
	check: (data: unknown) => ActivityProblem[];
};

function register<Data>(type: ActivityType<Data>): RegisteredActivityType {
	return {
		id: type.id,
		name: type.name,
		generation: type.generation,
		rubric: type.rubric,
		jsonSchema: z.toJSONSchema(type.schema) as Record<string, unknown>,
		check(data) {
			const parsed = type.schema.safeParse(data);
			if (!parsed.success)
				return parsed.error.issues.map((issue) => ({
					field: issue.path.join("."),
					message: issue.message,
				}));
			return type.validate(parsed.data);
		},
	};
}

/**
 * The only place where activity types are registered. Adding a type is creating its folder and adding it here; the
 * content model, the pipeline and the loading do not change.
 */
export const ACTIVITY_TYPES: readonly RegisteredActivityType[] = [register(testActivity)];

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

export type { ActivityProblem, ActivityType } from "./contract";
export type { TestData } from "./test";
export { testActivity } from "./test";
