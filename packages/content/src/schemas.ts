import { z } from "zod";

/** Review states a content file can hold. `published` is never written: merging to `main` publishes what is `reviewed`. */
export const FILE_STATUSES = ["draft", "reviewed"] as const;

/** Review state of a section, concept or activity in a content file. */
export type FileStatus = (typeof FILE_STATUSES)[number];

/** A SHA-256 in lower-case hexadecimal. */
const sha256 = z.string().regex(/^[0-9a-f]{64}$/, "tiene que ser un SHA-256 en hexadecimal");

/** A stable, readable id: lower-case words, digits, dots and hyphens, with `/` between levels. */
const contentId = z
	.string()
	.regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*(?:\/[a-z0-9]+(?:[.-][a-z0-9]+)*)*$/, "id no válido");

/**
 * Where an element comes from: the source file (its name, never a local path), the page and the SHA-256 of the
 * normalised quote. The quote itself is never stored.
 */
export const sourceRefSchema = z.strictObject({
	file: z
		.string()
		.min(1)
		.regex(/^[^/\\]+$/, "solo el nombre del archivo, sin ruta"),
	page: z.number().int().min(1),
	quote_sha256: sha256,
});

/** Where an element comes from. */
export type SourceRef = z.infer<typeof sourceRefSchema>;

/** Who gave a verdict: the pipeline's verifier, or the responsible person in a corrections PR. */
export const REVIEWERS = ["verifier", "person"] as const;

/**
 * The last verdict on an element, with its reasons when it was rejected. Without `by`, it is the verifier's; `by:
 * person` marks what the responsible person corrected or confirmed by hand (spec course-content, «Estados de
 * revisión»).
 */
export const reviewSchema = z.strictObject({
	verdict: z.enum(["approved", "rejected"]),
	by: z.enum(REVIEWERS).optional(),
	reasons: z.array(z.string().min(1)).default([]),
});

/** The last verdict on an element. */
export type Review = z.infer<typeof reviewSchema>;

/** The parts every reviewable element shares. */
const reviewable = {
	status: z.enum(FILE_STATUSES),
	source: sourceRefSchema,
	review: reviewSchema.optional(),
};

/** `course.yaml`. */
export const courseFileSchema = z.strictObject({
	id: contentId,
	title: z.string().min(1),
});

/** `module.yaml`. */
export const moduleFileSchema = z.strictObject({
	id: contentId,
	code: z.string().min(1),
	title: z.string().min(1),
	order: z.number().int().min(1),
});

/** `unit.yaml`: the unit, its source material and how it was generated. */
export const unitFileSchema = z.strictObject({
	id: contentId,
	number: z.number().int().min(1),
	title: z.string().min(1),
	material: z.strictObject({
		file: z
			.string()
			.min(1)
			.regex(/^[^/\\]+$/, "solo el nombre del archivo, sin ruta"),
		sha256,
	}),
	generation: z
		.strictObject({
			/** The model that generated the content. */
			model: z.string().min(1),
			/** The model that verified it, when it was another one. */
			verifier: z.string().min(1).optional(),
			/** Version of Claude Code, when it generated through the subscription (units before ingest-api always). */
			claude_code: z.string().min(1).optional(),
			/** Version of the Anthropic SDK, when it generated through the API. */
			sdk: z.string().min(1).optional(),
			pipeline: z.string().min(1),
			date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha AAAA-MM-DD"),
		})
		.optional(),
});

/** The frontmatter of a section file; its body is the lesson text in Markdown. */
export const sectionFrontmatterSchema = z.strictObject({
	id: contentId,
	number: z.string().regex(/^\d+(?:\.\d+)*$/, "numeración como 2.1.1"),
	title: z.string().min(1),
	...reviewable,
});

/** An activity inside a concept file; `data` is checked by the schema of its type. */
export const activityEntrySchema = z.strictObject({
	id: contentId,
	type: z.string().min(1),
	...reviewable,
	data: z.unknown(),
});

/** A concept file, with its activities. */
export const conceptFileSchema = z.strictObject({
	id: contentId,
	section: contentId,
	order: z.number().int().min(1),
	name: z.string().min(1),
	definition: z.string().min(1),
	...reviewable,
	activities: z.array(activityEntrySchema).default([]),
});
