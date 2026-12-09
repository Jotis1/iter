import type { z } from "zod";

/**
 * What every activity type brings, so that adding one touches nothing else: the schema of its data, the generation
 * instructions, the validation rules beyond the schema and the verification rubric. The renderer joins the contract
 * with the lesson reader.
 */
export type ActivityType<Data> = {
	/** The `type` that content files use, in kebab-case. */
	id: string;
	/** Human name of the type, in Spanish, for prompts and reports. */
	name: string;
	/** Schema of the activity's `data`. */
	schema: z.ZodType<Data>;
	/** Instructions for the model that generates activities of this type, in Spanish. */
	generation: string;
	/** Checks the schema cannot express; each problem names the field (`options.2.text`) and what is wrong. */
	validate: (data: Data) => ActivityProblem[];
	/** What the verifier must check before approving an activity of this type, in Spanish. */
	rubric: string;
};

/** A problem in an activity's data: the field path inside `data` and the message. */
export type ActivityProblem = { field: string; message: string };
