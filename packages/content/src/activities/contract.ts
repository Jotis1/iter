import type { z } from "zod";

/**
 * What every activity type brings, so that adding one touches nothing else: the schema of its data, the generation
 * instructions, the validation rules beyond the schema, the verification rubric, and what the reader needs to ask and
 * correct it: the prompt without the solution, the schema of an answer and the grading. How it looks on screen lives
 * in the app, one component per type.
 */
export type ActivityType<Data, Answer = unknown, Prompt = unknown, Graded = unknown> = {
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
	/**
	 * What is shown before answering: never the solution, since it reaches the browser. `random` (like `Math.random`)
	 * lets a type shuffle what it shows; the answer still names things the way the data does.
	 */
	prompt: (data: Data, random: () => number) => Prompt;
	/** Schema of an answer to this activity; it depends on the data (how many options, how many correct). */
	answer: (data: Data) => z.ZodType<Answer>;
	/** Corrects a valid answer: whether it is right and what to show once corrected. */
	grade: (data: Data, answer: Answer) => Grade<Graded>;
};

/** The result of grading an answer: whether it is right and what the reader shows after correcting. */
export type Grade<Graded = unknown> = { correct: boolean; feedback: Graded };

/** A problem in an activity's data: the field path inside `data` and the message. */
export type ActivityProblem = { field: string; message: string };
