import { stringify } from "yaml";
import type { z } from "zod";
import { joinFrontmatter } from "./internal/frontmatter";
import type {
	conceptFileSchema,
	courseFileSchema,
	moduleFileSchema,
	sectionFrontmatterSchema,
	unitFileSchema,
} from "./schemas";

// The same layout Biome gives the repo's YAML (4 spaces), so that generated files pass `biome ci` as written.
const YAML_OPTIONS = { indent: 4, lineWidth: 0 } as const;

/** Text of a `course.yaml`, `module.yaml` or `unit.yaml`. */
export function metaFile(
	data:
		| z.input<typeof courseFileSchema>
		| z.input<typeof moduleFileSchema>
		| z.input<typeof unitFileSchema>,
): string {
	return stringify(data, YAML_OPTIONS);
}

/** Text of a section file: its frontmatter and the lesson text. */
export function sectionFile(frontmatter: z.input<typeof sectionFrontmatterSchema>, body: string): string {
	// Biome does not format Markdown: the frontmatter keeps the 2 spaces of `.editorconfig`.
	return joinFrontmatter(stringify(frontmatter, { ...YAML_OPTIONS, indent: 2 }), body);
}

/** Text of a concept file, with its activities. */
export function conceptFile(concept: z.input<typeof conceptFileSchema>): string {
	return stringify(concept, YAML_OPTIONS);
}

/** A file name from a title: lower case, no accents, words joined by hyphens. */
export function slug(text: string): string {
	return text
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}
