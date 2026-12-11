import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import { validateActivityData } from "./activities";
import { splitFrontmatter } from "./internal/frontmatter";
import {
	conceptFileSchema,
	courseFileSchema,
	type FileStatus,
	moduleFileSchema,
	type Review,
	type SourceRef,
	sectionFrontmatterSchema,
	unitFileSchema,
} from "./schemas";

/** A problem in the content folder: the file (relative to the folder), the field when there is one, and the message. */
export type ContentProblem = { file: string; field?: string; message: string };

/** What sections, concepts and activities share: review state, source and last verdict. */
type Reviewable = { status: FileStatus; source: SourceRef; review: Review | undefined; file: string };

/** A course, from its `course.yaml`. */
export type Course = { id: string; title: string; file: string };
/** A module, from its `module.yaml`. */
export type Module = {
	id: string;
	courseId: string;
	code: string;
	title: string;
	order: number;
	file: string;
};
/** A unit, from its `unit.yaml`. */
export type Unit = z.infer<typeof unitFileSchema> & { moduleId: string; file: string };
/** A section, from its Markdown file; `body` is the lesson text. */
export type Section = Reviewable & {
	id: string;
	unitId: string;
	number: string;
	parentId: string | null;
	title: string;
	body: string;
};
/** A concept, from its YAML file. */
export type Concept = Reviewable & {
	id: string;
	unitId: string;
	sectionId: string;
	order: number;
	name: string;
	definition: string;
};
/** An activity inside a concept file; `data` already passed its type's checks. */
export type Activity = Reviewable & {
	id: string;
	conceptId: string;
	order: number;
	type: string;
	data: unknown;
};

/** Everything in a content folder, flat, with each element pointing to its parent. */
export type ContentSet = {
	courses: Course[];
	modules: Module[];
	units: Unit[];
	sections: Section[];
	concepts: Concept[];
	activities: Activity[];
};

const HTML = /<\/?[a-z][^>]*>|<!--/i;
const UNIT_ENTRIES = ["unit.yaml", "sections", "concepts"];

/** Unit id from its module and number: `cis` and 1 give `cis-01`. */
export function unitId(moduleId: string, number: number): string {
	return `${moduleId}-${String(number).padStart(2, "0")}`;
}

/** Section id from its unit and number: `cis-01` and `2.1.1` give `cis-01/2.1.1`. */
export function sectionId(unit: string, number: string): string {
	return `${unit}/${number}`;
}

/** Number of the parent section (`2.1.1` gives `2.1`), or `null` for a top-level section. */
export function parentNumber(number: string): string | null {
	const at = number.lastIndexOf(".");
	return at === -1 ? null : number.slice(0, at);
}

/**
 * Reads and validates the content folder at `root`: schemas, unique ids, parents that exist, coherent numbering,
 * registered activity types and lesson text without HTML. Returns what it could read and every problem it found.
 */
export function loadContent(root: string): { content: ContentSet; problems: ContentProblem[] } {
	const content: ContentSet = {
		courses: [],
		modules: [],
		units: [],
		sections: [],
		concepts: [],
		activities: [],
	};
	const problems: ContentProblem[] = [];
	const rel = (path: string) => relative(root, path).split(sep).join("/");
	const problem = (path: string, message: string, field?: string) =>
		problems.push(
			field === undefined ? { file: rel(path), message } : { file: rel(path), field, message },
		);

	function parsed<T>(path: string, schema: z.ZodType<T>, raw: unknown): T | null {
		const result = schema.safeParse(raw);
		if (result.success) return result.data;
		for (const issue of result.error.issues)
			problem(path, issue.message, issue.path.join(".") || undefined);
		return null;
	}

	function readYaml<T>(path: string, schema: z.ZodType<T>): T | null {
		if (!existsSync(path)) {
			problem(path, "falta el archivo");
			return null;
		}
		try {
			return parsed(path, schema, parseYaml(readFileSync(path, "utf8")));
		} catch (error) {
			problem(path, `YAML no válido: ${(error as Error).message}`);
			return null;
		}
	}

	function checkReview(path: string, status: FileStatus, review: Review | undefined, prefix = "") {
		if (status === "reviewed" && review?.verdict !== "approved")
			problem(
				path,
				"está en `reviewed` sin un veredicto `approved`, del verificador o de la persona responsable",
				`${prefix}review`,
			);
		if (review?.by === "person" && review.verdict !== "approved")
			problem(
				path,
				"la persona responsable solo aprueba: lo que no aprueba se deja en `draft` o se quita",
				`${prefix}review.by`,
			);
		if (review?.verdict === "rejected" && review.reasons.length === 0)
			problem(path, "un rechazo tiene que dar sus motivos", `${prefix}review.reasons`);
		if (review?.verdict === "rejected" && status !== "draft")
			problem(path, "lo rechazado se queda en `draft`", `${prefix}status`);
	}

	if (!existsSync(root))
		return { content, problems: [{ file: ".", message: "no existe la carpeta de contenido" }] };

	for (const courseDir of subdirs(root)) {
		const coursePath = join(root, courseDir, "course.yaml");
		const course = readYaml(coursePath, courseFileSchema);
		if (!course) continue;
		content.courses.push({ ...course, file: rel(coursePath) });

		for (const moduleDir of subdirs(join(root, courseDir))) {
			const modulePath = join(root, courseDir, moduleDir, "module.yaml");
			const mod = readYaml(modulePath, moduleFileSchema);
			if (!mod) continue;
			content.modules.push({ ...mod, courseId: course.id, file: rel(modulePath) });

			for (const unitDir of subdirs(join(root, courseDir, moduleDir))) {
				const dir = join(root, courseDir, moduleDir, unitDir);
				const unitPath = join(dir, "unit.yaml");
				const unit = readYaml(unitPath, unitFileSchema);
				if (!unit) continue;
				if (unit.id !== unitId(mod.id, unit.number))
					problem(unitPath, `tiene que ser «${unitId(mod.id, unit.number)}»`, "id");
				content.units.push({ ...unit, moduleId: mod.id, file: rel(unitPath) });
				for (const entry of readdirSync(dir))
					if (!UNIT_ENTRIES.includes(entry))
						problem(
							join(dir, entry),
							"no se espera aquí: una unidad solo tiene `unit.yaml`, `sections/` y `concepts/`",
						);
				readSections(dir, unit.id);
				readConcepts(dir, unit.id);
			}
		}
	}

	function readSections(dir: string, unit: string) {
		for (const name of files(join(dir, "sections"), ".md")) {
			const path = join(dir, "sections", name);
			const split = splitFrontmatter(readFileSync(path, "utf8"));
			if (!split) {
				problem(path, "falta el frontmatter entre dos líneas `---`");
				continue;
			}
			let raw: unknown;
			try {
				raw = parseYaml(split.frontmatter);
			} catch (error) {
				problem(path, `frontmatter no válido: ${(error as Error).message}`);
				continue;
			}
			const fm = parsed(path, sectionFrontmatterSchema, raw);
			if (!fm) continue;
			if (fm.id !== sectionId(unit, fm.number))
				problem(path, `tiene que ser «${sectionId(unit, fm.number)}»`, "id");
			const body = split.body.trim();
			if (!body) problem(path, "el apartado no tiene texto de lección", "body");
			if (HTML.test(body)) problem(path, "el texto de lección no admite HTML", "body");
			checkReview(path, fm.status, fm.review);
			const parent = parentNumber(fm.number);
			content.sections.push({
				id: fm.id,
				unitId: unit,
				number: fm.number,
				parentId: parent === null ? null : sectionId(unit, parent),
				title: fm.title,
				body,
				status: fm.status,
				source: fm.source,
				review: fm.review,
				file: rel(path),
			});
		}
	}

	function readConcepts(dir: string, unit: string) {
		for (const name of files(join(dir, "concepts"), ".yaml")) {
			const path = join(dir, "concepts", name);
			const concept = readYaml(path, conceptFileSchema);
			if (!concept) continue;
			if (!concept.id.startsWith(`${unit}/`)) problem(path, `tiene que empezar por «${unit}/»`, "id");
			checkReview(path, concept.status, concept.review);
			content.concepts.push({
				id: concept.id,
				unitId: unit,
				sectionId: concept.section,
				order: concept.order,
				name: concept.name,
				definition: concept.definition,
				status: concept.status,
				source: concept.source,
				review: concept.review,
				file: rel(path),
			});
			concept.activities.forEach((activity, i) => {
				const at = `activities.${i}.`;
				if (!activity.id.startsWith(`${concept.id}/`))
					problem(path, `tiene que empezar por «${concept.id}/»`, `${at}id`);
				for (const p of validateActivityData(activity.type, activity.data))
					problem(path, p.message, `${at}${p.field}`);
				checkReview(path, activity.status, activity.review, at);
				content.activities.push({
					id: activity.id,
					conceptId: concept.id,
					order: i + 1,
					type: activity.type,
					data: activity.data,
					status: activity.status,
					source: activity.source,
					review: activity.review,
					file: rel(path),
				});
			});
		}
	}

	checkUnique(content.courses, problems);
	checkUnique(content.modules, problems);
	checkUnique(content.units, problems);
	checkUnique(content.sections, problems);
	checkUnique(content.concepts, problems);
	checkUnique(content.activities, problems);

	// A file that did not parse is missing from `content`: checking references now would blame its children too.
	if (problems.length > 0) return { content, problems };
	const sectionIds = new Set(content.sections.map((s) => s.id));
	for (const s of content.sections)
		if (s.parentId !== null && !sectionIds.has(s.parentId))
			problems.push({
				file: s.file,
				field: "number",
				message: `no existe el apartado padre «${s.parentId}»`,
			});
	for (const c of content.concepts) {
		if (!sectionIds.has(c.sectionId))
			problems.push({
				file: c.file,
				field: "section",
				message: `no existe el apartado «${c.sectionId}»`,
			});
		else if (!c.sectionId.startsWith(`${c.unitId}/`))
			problems.push({ file: c.file, field: "section", message: "el apartado es de otra unidad" });
	}

	return { content, problems };
}

function checkUnique(items: readonly { id: string; file: string }[], problems: ContentProblem[]) {
	const first = new Map<string, string>();
	for (const item of items) {
		const other = first.get(item.id);
		if (other === undefined) first.set(item.id, item.file);
		else problems.push({ file: item.file, field: "id", message: `«${item.id}» ya está en ${other}` });
	}
}

function subdirs(dir: string): string[] {
	return readdirSync(dir)
		.filter((name) => statSync(join(dir, name)).isDirectory())
		.sort();
}

function files(dir: string, extension: string): string[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((name) => name.endsWith(extension))
		.sort();
}
