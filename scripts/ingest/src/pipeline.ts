// The ingest of one unit (content-model-and-ingest, decision 6): structure, generation per section, quote checks,
// verification per section with a clean context, one retry, files and report. Every model call goes through `Model`.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import {
	type ContentProblem,
	conceptFile,
	loadContent,
	metaFile,
	parentNumber,
	sectionFile,
	sectionId,
	slug,
	unitId,
	validateActivityData,
} from "me.jotis.iter.content";
import type { z } from "zod";
import { checkReplace, unitPrefix } from "./config";
import type { Model } from "./model";
import { checkQuote, pageTexts } from "./pdf";
import {
	type ActivityAnswer,
	activityAnswer,
	type ConceptAnswer,
	conceptAnswer,
	jsonSchemaOf,
	type LessonAnswer,
	lessonAnswer,
	plainTypography,
	regenerationPrompt,
	type SectionContext,
	sectionAnswer,
	sectionPrompt,
	structureAnswer,
	structurePrompt,
	type VerifyItem,
	verificationAnswer,
	verificationPrompt,
} from "./prompts";

export type IngestOptions = {
	course: string;
	module: string;
	unit: number;
	/** Path of the PDF, already checked to be outside the repo. */
	pdf: string;
	/** The name the model sees the PDF by, in its working folder. */
	pdfName: string;
	/** The content folder: apps/web/content. */
	contentRoot: string;
	replace: boolean;
	model: Model;
	/** Version of Claude Code and of the pipeline, and the model id, for the metadata. */
	generator: { model: string; claudeCode: string; pipeline: string };
	now: Date;
	/** How many sections are generated at the same time. */
	concurrency: number;
	log?: (message: string) => void;
};

type Status = "draft" | "reviewed";
type Review = { verdict: "approved" | "rejected"; reasons: string[] };
type Source = { file: string; page: number; quote_sha256: string };

/** An element after verification: what was generated, its source, its state and its last verdict. */
type Element<T> = { answer: T; source: Source; status: Status; review: Review };

type SectionResult = {
	context: SectionContext;
	lesson: Element<LessonAnswer>;
	concepts: { concept: Element<ConceptAnswer>; activities: Element<ActivityAnswer>[] }[];
};

/** What one run did: counts, rejections with reasons, discards, aborted sections and validation problems. */
export type IngestReport = {
	unitId: string;
	unitDir: string | null;
	counts: Record<"sections" | "concepts" | "activities", { reviewed: number; draft: number }>;
	rejected: { id: string; reasons: string[] }[];
	discarded: { where: string; reason: string }[];
	aborted: { section: string; reason: string }[];
	problems: ContentProblem[];
};

/** Asks the model and checks the answer against its schema; a wrong answer or a failed call is retried once. */
async function ask<T>(model: Model, schema: z.ZodType<T>, prompt: string): Promise<T> {
	// The API wants an object at the root of the schema; an activity is an `anyOf`, so it goes inside `value`
	const inner = jsonSchemaOf(schema);
	const wrapped = inner.type !== "object";
	const json = wrapped
		? { type: "object", properties: { value: inner }, required: ["value"], additionalProperties: false }
		: inner;
	let last = "";
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const raw = await model({ prompt, schema: json });
			const parsed = schema.safeParse(wrapped ? (raw as { value?: unknown } | null)?.value : raw);
			if (parsed.success) return plainTypography(parsed.data);
			last = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
		} catch (error) {
			last = error instanceof Error ? error.message : String(error);
		}
	}
	throw new Error(`la respuesta del modelo no fue válida dos veces (${last})`);
}

/** Runs `task` over `items` with at most `limit` at a time, keeping the order of the results. */
async function pool<T, R>(items: readonly T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
	const results: R[] = new Array(items.length);
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const i = next++;
			results[i] = await task(items[i] as T);
		}
	};
	await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
	return results;
}

const approved = (): Review => ({ verdict: "approved", reasons: [] });

/**
 * Generates, checks and verifies one unit and writes its files. Refuses an existing unit without `replace` before any
 * model call. Never touches other units.
 */
export async function runIngest(o: IngestOptions): Promise<IngestReport> {
	const log = o.log ?? (() => {});
	const moduleDir = join(o.contentRoot, o.course, o.module);
	const existing = checkReplace(moduleDir, o.unit, o.replace);
	const id = unitId(o.module, o.unit);
	const report: IngestReport = {
		unitId: id,
		unitDir: null,
		counts: {
			sections: { reviewed: 0, draft: 0 },
			concepts: { reviewed: 0, draft: 0 },
			activities: { reviewed: 0, draft: 0 },
		},
		rejected: [],
		discarded: [],
		aborted: [],
		problems: [],
	};

	const bytes = readFileSync(o.pdf);
	const pages = await pageTexts(bytes);
	const file = o.pdfName;

	log("Estructura de la unidad...");
	const structure = await ask(o.model, structureAnswer, structurePrompt(o.pdfName));
	const numbers = new Set<string>();
	const sections = structure.sections.filter((s) => {
		const parent = parentNumber(s.number);
		const why = numbers.has(s.number)
			? "numeración repetida"
			: parent !== null && !numbers.has(parent)
				? `falta su apartado padre ${parent}`
				: s.first_page > s.last_page || s.last_page > pages.length
					? "páginas fuera del PDF"
					: null;
		if (why) report.discarded.push({ where: `apartado ${s.number}`, reason: why });
		else numbers.add(s.number);
		return why === null;
	});
	const outline = sections.map((s) => `${s.number} ${s.title}`).join("\n");

	/** The source of an answer when its quote is on its page, or `null` after noting the discard. */
	const sourceOf = (where: string, ref: { quote: string; page: number }): Source | null => {
		const sha = checkQuote(pages, ref);
		if (sha === null) {
			report.discarded.push({ where, reason: `la cita no está en la página ${ref.page}` });
			return null;
		}
		return { file, page: ref.page, quote_sha256: sha };
	};

	/** Whether an activity's data passes its type, noting the discard when it does not. */
	const validActivity = (where: string, a: ActivityAnswer): boolean => {
		const problems = validateActivityData(a.type, a.data);
		if (problems.length > 0)
			report.discarded.push({
				where,
				reason: problems.map((p) => `${p.field}: ${p.message}`).join("; "),
			});
		return problems.length === 0;
	};

	// The activities of a concept are of different types (specs/content-ingest, «Generación por unidad»): the first one
	// stays and a later one of the same type is discarded, like an element whose quote is not on its page
	const repeatsType = (
		where: string,
		type: string,
		others: readonly Element<ActivityAnswer>[],
	): boolean => {
		if (!others.some((o) => o.answer.type === type)) return false;
		report.discarded.push({ where, reason: `repite el tipo «${type}» de otra actividad del concepto` });
		return true;
	};

	const processSection = async (s: (typeof sections)[number]): Promise<SectionResult | null> => {
		const context: SectionContext = { ...s, outline };
		const at = `apartado ${s.number}`;
		log(`Apartado ${s.number} ${s.title}...`);
		const generated = await ask(o.model, sectionAnswer, sectionPrompt(o.pdfName, context));

		const lessonSource = sourceOf(`${at}, lección`, generated.lesson);
		if (!lessonSource) return null;
		const result: SectionResult = {
			context,
			lesson: { answer: generated.lesson, source: lessonSource, status: "draft", review: approved() },
			concepts: [],
		};
		for (const c of generated.concepts) {
			const where = `${at}, concepto «${c.name}»`;
			const source = sourceOf(where, c);
			if (!source) continue;
			const { activities, ...concept } = c;
			const kept: Element<ActivityAnswer>[] = [];
			for (const [ai, a] of activities.entries()) {
				const aw = `${where}, actividad ${ai + 1}`;
				if (!validActivity(aw, a)) continue;
				if (repeatsType(aw, a.type, kept)) continue;
				const as = sourceOf(aw, a);
				if (as) kept.push({ answer: a, source: as, status: "draft", review: approved() });
			}
			result.concepts.push({
				concept: { answer: concept, source, status: "draft", review: approved() },
				activities: kept,
			});
		}

		// Every element of the section, by its key, to verify it and to put the verdict back
		type Slot = { item: VerifyItem; element: Element<unknown>; schema: z.ZodType<unknown> };
		const slots: Slot[] = [
			{
				item: { key: "leccion", kind: "lección", content: result.lesson.answer },
				element: result.lesson as Element<unknown>,
				schema: lessonAnswer,
			},
		];
		result.concepts.forEach(({ concept, activities }, i) => {
			slots.push({
				item: { key: `concepto-${i + 1}`, kind: "concepto", content: concept.answer },
				element: concept as Element<unknown>,
				schema: conceptAnswer,
			});
			activities.forEach((a, j) => {
				slots.push({
					item: {
						key: `concepto-${i + 1}-actividad-${j + 1}`,
						kind: "actividad",
						content: { concepto: concept.answer.name, ...a.answer },
					},
					element: a as Element<unknown>,
					schema: activityAnswer,
				});
			});
		});

		const verify = async (batch: readonly Slot[]) => {
			const answer = await ask(
				o.model,
				verificationAnswer,
				verificationPrompt(
					o.pdfName,
					context,
					batch.map((b) => b.item),
				),
			);
			const byKey = new Map(answer.verdicts.map((v) => [v.key, v]));
			return batch.map((b): Review => {
				const v = byKey.get(b.item.key);
				if (!v)
					return {
						verdict: "rejected",
						reasons: ["El verificador no dio veredicto para este elemento."],
					};
				return v.verdict === "approved"
					? approved()
					: {
							verdict: "rejected",
							reasons: v.reasons.length > 0 ? v.reasons : ["Rechazado sin motivos."],
						};
			});
		};

		const first = await verify(slots);
		const retry: Slot[] = [];
		slots.forEach((slot, i) => {
			const review = first[i] as Review;
			slot.element.review = review;
			slot.element.status = review.verdict === "approved" ? "reviewed" : "draft";
			if (review.verdict === "rejected") retry.push(slot);
		});

		// The other activities of the concept an activity belongs to
		const siblingsOf = (slot: Slot): Element<ActivityAnswer>[] =>
			result.concepts
				.find((c) => c.activities.includes(slot.element as Element<ActivityAnswer>))
				?.activities.filter((a) => a !== slot.element) ?? [];

		// One retry: regenerate each rejected element with the reasons, check it and verify all of them again
		const regenerated: Slot[] = [];
		for (const slot of retry) {
			const where = `${at}, ${slot.item.kind} ${slot.item.key} (reintento)`;
			try {
				const fresh = (await ask(
					o.model,
					slot.schema,
					regenerationPrompt(o.pdfName, context, slot.item, slot.element.review.reasons),
				)) as { quote: string; page: number };
				if (slot.item.kind === "actividad" && !validActivity(where, fresh as ActivityAnswer))
					continue;
				if (
					slot.item.kind === "actividad" &&
					repeatsType(where, (fresh as ActivityAnswer).type, siblingsOf(slot))
				)
					continue;
				const source = sourceOf(where, fresh);
				if (!source) continue;
				const content =
					slot.item.kind === "actividad"
						? { concepto: (slot.item.content as { concepto: string }).concepto, ...fresh }
						: fresh;
				regenerated.push({
					...slot,
					item: { ...slot.item, content },
					element: { ...slot.element, answer: fresh, source },
				});
			} catch (error) {
				report.discarded.push({
					where,
					reason: error instanceof Error ? error.message : String(error),
				});
			}
		}
		if (regenerated.length > 0) {
			const second = await verify(regenerated);
			regenerated.forEach((slot, i) => {
				const review = second[i] as Review;
				// Copy the new version into the element the section holds
				const target = slot.element;
				const original = retry.find((r) => r.item.key === slot.item.key)?.element;
				if (!original) return;
				original.answer = target.answer;
				original.source = target.source;
				original.review = review;
				original.status = review.verdict === "approved" ? "reviewed" : "draft";
			});
		}
		return result;
	};

	const results = await pool(sections, o.concurrency, async (s) => {
		try {
			return await processSection(s);
		} catch (error) {
			report.aborted.push({
				section: `${s.number} ${s.title}`,
				reason: error instanceof Error ? error.message : String(error),
			});
			return null;
		}
	});

	// A section that did not make it takes its subsections with it: the hierarchy must stay whole
	const kept = new Set<string>();
	const done: SectionResult[] = [];
	results.forEach((r, i) => {
		const s = sections[i];
		if (!r || !s) return;
		const parent = parentNumber(s.number);
		if (parent !== null && !kept.has(parent)) {
			report.discarded.push({
				where: `apartado ${s.number}`,
				reason: `su apartado padre ${parent} no se generó`,
			});
			return;
		}
		kept.add(s.number);
		done.push(r);
	});

	// Files: course and module only when missing; the unit replaces the old one only with --replace
	const courseFile = join(o.contentRoot, o.course, "course.yaml");
	if (!existsSync(courseFile)) {
		mkdirSync(join(o.contentRoot, o.course), { recursive: true });
		writeFileSync(courseFile, metaFile({ id: o.course, title: structure.course_title }));
	}
	const moduleFile = join(moduleDir, "module.yaml");
	if (!existsSync(moduleFile)) {
		mkdirSync(moduleDir, { recursive: true });
		const siblings = readdirSync(join(o.contentRoot, o.course)).filter((n) =>
			existsSync(join(o.contentRoot, o.course, n, "module.yaml")),
		).length;
		writeFileSync(
			moduleFile,
			metaFile({
				id: o.module,
				code: o.module.toUpperCase(),
				title: structure.module_title,
				order: siblings + 1,
			}),
		);
	}
	if (existing) rmSync(existing, { recursive: true, force: true });
	const unitDir = join(moduleDir, `${unitPrefix(o.unit)}${slug(structure.unit_title)}`);
	mkdirSync(join(unitDir, "sections"), { recursive: true });
	mkdirSync(join(unitDir, "concepts"), { recursive: true });
	report.unitDir = relative(o.contentRoot, unitDir).split(sep).join("/");
	writeFileSync(
		join(unitDir, "unit.yaml"),
		metaFile({
			id,
			number: o.unit,
			title: structure.unit_title,
			material: { file, sha256: createHash("sha256").update(bytes).digest("hex") },
			generation: {
				model: o.generator.model,
				claude_code: o.generator.claudeCode,
				pipeline: o.generator.pipeline,
				date: o.now.toISOString().slice(0, 10),
			},
		}),
	);

	const conceptIds = new Set<string>();
	const count = (key: keyof IngestReport["counts"], e: Element<unknown>, eid: string) => {
		report.counts[key][e.status]++;
		if (e.status === "draft") report.rejected.push({ id: eid, reasons: e.review.reasons });
	};
	for (const r of done) {
		const sid = sectionId(id, r.context.number);
		count("sections", r.lesson as Element<unknown>, sid);
		writeFileSync(
			join(unitDir, "sections", `${r.context.number.replaceAll(".", "-")}-${slug(r.context.title)}.md`),
			sectionFile(
				{
					id: sid,
					number: r.context.number,
					title: r.context.title,
					status: r.lesson.status,
					source: r.lesson.source,
					review: r.lesson.review,
				},
				r.lesson.answer.body,
			),
		);
		r.concepts.forEach(({ concept, activities }, i) => {
			let name = slug(concept.answer.name) || "concepto";
			for (let n = 2; conceptIds.has(`${id}/${name}`); n++) name = `${slug(concept.answer.name)}-${n}`;
			const cid = `${id}/${name}`;
			conceptIds.add(cid);
			count("concepts", concept as Element<unknown>, cid);
			const perType = new Map<string, number>();
			const entries = activities.map((a) => {
				const n = (perType.get(a.answer.type) ?? 0) + 1;
				perType.set(a.answer.type, n);
				const aid = `${cid}/${a.answer.type}-${n}`;
				count("activities", a as Element<unknown>, aid);
				return {
					id: aid,
					type: a.answer.type,
					status: a.status,
					source: a.source,
					review: a.review,
					data: a.answer.data,
				};
			});
			writeFileSync(
				join(unitDir, "concepts", `${name}.yaml`),
				conceptFile({
					id: cid,
					section: sid,
					order: i + 1,
					name: concept.answer.name,
					definition: concept.answer.definition,
					status: concept.status,
					source: concept.source,
					review: concept.review,
					activities: entries,
				}),
			);
		});
	}

	report.problems = loadContent(o.contentRoot).problems;
	return report;
}

/** The report of a run, in Spanish and in Markdown, with the rejections first: it goes into the PR description. */
export function formatReport(r: IngestReport): string {
	const lines: string[] = [`## Ingesta de la unidad ${r.unitId}`, ""];
	if (r.problems.length > 0) {
		lines.push("### El contenido no valida", "");
		for (const p of r.problems)
			lines.push(`- \`${p.file}\`${p.field ? ` (${p.field})` : ""}: ${p.message}`);
		lines.push("");
	}
	lines.push(`### Rechazado dos veces: queda en \`draft\` (${r.rejected.length})`, "");
	if (r.rejected.length === 0) lines.push("Nada.");
	for (const x of r.rejected) lines.push(`- \`${x.id}\`: ${x.reasons.join(" ")}`);
	lines.push("", `### Descartado (${r.discarded.length})`, "");
	if (r.discarded.length === 0) lines.push("Nada.");
	for (const x of r.discarded) lines.push(`- ${x.where}: ${x.reason}`);
	if (r.aborted.length > 0) {
		lines.push("", `### Apartados que no se pudieron generar (${r.aborted.length})`, "");
		for (const x of r.aborted) lines.push(`- ${x.section}: ${x.reason}`);
	}
	const c = r.counts;
	lines.push(
		"",
		"### Generado",
		"",
		"| | En `reviewed` | En `draft` |",
		"| --- | --- | --- |",
		`| Apartados | ${c.sections.reviewed} | ${c.sections.draft} |`,
		`| Conceptos | ${c.concepts.reviewed} | ${c.concepts.draft} |`,
		`| Actividades | ${c.activities.reviewed} | ${c.activities.draft} |`,
	);
	if (r.unitDir) lines.push("", `Archivos en \`apps/web/content/${r.unitDir}\`.`);
	return lines.join("\n");
}
