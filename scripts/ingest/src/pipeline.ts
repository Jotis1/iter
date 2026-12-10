// The ingest of one unit (content-model-and-ingest, decision 6; ingest-api): the material as Markdown, structure,
// generation per section, quote checks, verification per section with a clean context and one retry, all kept in the
// working folder as it finishes, and the unit written in two phases only when it is whole. Every model call goes
// through `Model`.
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	conceptFile,
	metaFile,
	parentNumber,
	sectionFile,
	sectionId,
	slug,
	unitId,
} from "me.jotis.iter.content";
import { checkReplace, IngestError, unitPrefix } from "./config";
import { unitMaterial } from "./material";
import { type Model, ModelUnavailable } from "./model";
import { type Billing, costOf, NO_USAGE, type Task } from "./models";
import { pageTexts } from "./pdf";
import {
	type ActivityAnswer,
	activityAnswer,
	CONVERSION_SYSTEM_PROMPT,
	type ConceptAnswer,
	conceptAnswer,
	conversionAnswer,
	conversionPrompt,
	type LessonAnswer,
	lessonAnswer,
	type SectionContext,
	type StructureAnswer,
	SYSTEM_PROMPT,
	sectionAnswer,
	sectionPrompt,
	structureAnswer,
	structurePrompt,
} from "./prompts";
import {
	type Ask,
	approved,
	type CallRecord,
	checks,
	type Element,
	emptyReport,
	type FileOps,
	type IngestReport,
	makeAsk,
	runSections,
	type Slot,
	verifyAndRetry,
	writeUnit,
} from "./steps";
import { type RunKey, Work } from "./work";

export type { IngestReport } from "./steps";

export type IngestOptions = {
	course: string;
	module: string;
	unit: number;
	/** Path of the PDF, already checked to be outside the repo. */
	pdf: string;
	/** The file name of the PDF, for the sources. */
	pdfName: string;
	/** The content folder: apps/web/content. */
	contentRoot: string;
	replace: boolean;
	model: Model;
	/** The working folder of this unit, outside the repo. */
	workDir: string;
	/** Throws away the work of an earlier run. */
	fresh: boolean;
	/** Only these sections, to measure: the unit is not written. */
	only: string[] | null;
	/** What generates, for the metadata of the unit. */
	generator: { models: Record<Task, string>; claudeCode?: string; sdk?: string; pipeline: string };
	billing: Billing;
	/** The command that goes on with this run, for the report. */
	resumeCommand: string;
	now: Date;
	/** How many sections are generated at the same time. */
	concurrency: number;
	log?: (message: string) => void;
	/** Only for the tests: file operations of the two-phase write. */
	files?: FileOps;
};

/** What both modes need before generating: the report, the working folder, the PDF's pages and the `ask` of the run. */
export type Prepared = {
	report: IngestReport;
	work: Work;
	pages: string[];
	sha256: string;
	ask: Ask;
};

/**
 * Opens the working folder and gets the material as Markdown, converting the PDF only when needed. Returns the report
 * alone when the model cannot be used.
 */
export async function prepare(
	o: IngestOptions,
	mode: RunKey["mode"],
): Promise<Prepared | { stoppedReport: IngestReport }> {
	const log = o.log ?? (() => {});
	const bytes = readFileSync(o.pdf);
	const pages = await pageTexts(bytes);
	const sha256 = createHash("sha256").update(bytes).digest("hex");
	const { work, discarded } = Work.open(
		o.workDir,
		{ mode, pdfSha256: sha256, pipeline: o.generator.pipeline },
		o.fresh,
	);
	if (discarded) log(`Se descarta el trabajo de una ejecución anterior: ${discarded}.`);
	const report = emptyReport(
		mode,
		unitId(o.module, o.unit),
		work.run.consumption,
		o.billing,
		o.resumeCommand,
	);
	report.workDiscarded = discarded;
	// Every call goes to the report and to calls.jsonl, which keeps the calls of every part of a run
	const onCall = (call: CallRecord) => {
		report.calls.push(call);
		appendFileSync(join(work.dir, "calls.jsonl"), `${JSON.stringify(call)}\n`);
	};
	const convertAsk = makeAsk(
		o.model,
		work.run.consumption,
		{
			system: CONVERSION_SYSTEM_PROMPT,
			material: null,
			pdf: o.pdf,
		},
		onCall,
	);
	try {
		const { markdown, converted } = await unitMaterial({
			pdf: o.pdf,
			bytes,
			pages,
			model: o.generator.models.convert,
			convert: (first, last) =>
				convertAsk("convert", conversionAnswer, conversionPrompt(o.pdfName, first, last)),
			log,
		});
		if (converted) work.saveRun();
		const ask = makeAsk(
			o.model,
			work.run.consumption,
			{ system: SYSTEM_PROMPT, material: markdown },
			onCall,
		);
		return { report, work, pages, sha256, ask };
	} catch (error) {
		if (!(error instanceof ModelUnavailable)) throw error;
		work.saveRun();
		report.stopped = { reason: error.message, resetsAt: error.resetsAt };
		return { stoppedReport: report };
	}
}

/** A section as the working folder keeps it: everything generated and verified. */
type SectionResult = {
	context: SectionContext;
	lesson: Element<LessonAnswer>;
	concepts: { concept: Element<ConceptAnswer>; activities: Element<ActivityAnswer>[] }[];
};

type StructureSaved = {
	structure: StructureAnswer;
	sections: StructureAnswer["sections"];
	discarded: IngestReport["discarded"];
};

/**
 * Generates, checks and verifies one unit and writes its files when it is whole. Refuses an existing unit without
 * `replace` before any model call. Never touches other units.
 */
export async function runIngest(o: IngestOptions): Promise<IngestReport> {
	const log = o.log ?? (() => {});
	const moduleDir = join(o.contentRoot, o.course, o.module);
	const existing = checkReplace(moduleDir, o.unit, o.replace);
	const prepared = await prepare(o, "generate");
	if ("stoppedReport" in prepared) return prepared.stoppedReport;
	const { report, work, pages, sha256, ask } = prepared;
	const id = report.unitId;
	const check = checks(report, pages, o.pdfName);

	let saved = work.readStructure<StructureSaved>();
	if (!saved) {
		log("Estructura de la unidad...");
		let structure: StructureAnswer;
		try {
			structure = await ask("structure", structureAnswer, structurePrompt());
		} catch (error) {
			if (!(error instanceof ModelUnavailable)) throw error;
			work.saveRun();
			report.stopped = { reason: error.message, resetsAt: error.resetsAt };
			return report;
		}
		const numbers = new Set<string>();
		const discarded: IngestReport["discarded"] = [];
		const sections = structure.sections.filter((s) => {
			const parent = parentNumber(s.number);
			const why = numbers.has(s.number)
				? "numeración repetida"
				: parent !== null && !numbers.has(parent)
					? `falta su apartado padre ${parent}`
					: s.first_page > s.last_page || s.last_page > pages.length
						? "páginas fuera del PDF"
						: null;
			if (why) discarded.push({ where: `apartado ${s.number}`, reason: why });
			else numbers.add(s.number);
			return why === null;
		});
		saved = { structure, sections, discarded };
		work.writeStructure(saved);
	}
	const { structure, sections } = saved;
	report.discarded.push(...saved.discarded);
	const outline = sections.map((s) => `${s.number} ${s.title}`).join("\n");

	if (o.only) {
		const unknown = o.only.filter((n) => !sections.some((s) => s.number === n));
		if (unknown.length > 0)
			throw new IngestError(
				`La unidad no tiene estos apartados: ${unknown.join(", ")}. Tiene: ${sections.map((s) => s.number).join(", ")}.`,
			);
		report.only = o.only;
	}

	const processSection = async (s: (typeof sections)[number]): Promise<SectionResult> => {
		const context: SectionContext = { ...s, outline };
		const at = `apartado ${s.number}`;
		log(`Apartado ${s.number} ${s.title}...`);
		const generated = await ask("generate", sectionAnswer, sectionPrompt(context));

		const lessonSource = check.sourceOf(`${at}, lección`, generated.lesson);
		if (!lessonSource)
			throw new Error(`la cita de la lección no está en la página ${generated.lesson.page}`);
		const result: SectionResult = {
			context,
			lesson: { answer: generated.lesson, source: lessonSource, status: "draft", review: approved() },
			concepts: [],
		};
		for (const c of generated.concepts) {
			const where = `${at}, concepto «${c.name}»`;
			const source = check.sourceOf(where, c);
			if (!source) continue;
			const { activities, ...concept } = c;
			const kept: Element<ActivityAnswer>[] = [];
			for (const [ai, a] of activities.entries()) {
				const aw = `${where}, actividad ${ai + 1}`;
				if (!check.validActivity(aw, a)) continue;
				if (
					check.repeatsType(
						aw,
						a.type,
						kept.map((k) => k.answer.type),
					)
				)
					continue;
				const as = check.sourceOf(aw, a);
				if (as) kept.push({ answer: a, source: as, status: "draft", review: approved() });
			}
			result.concepts.push({
				concept: { answer: concept, source, status: "draft", review: approved() },
				activities: kept,
			});
		}

		// Every element of the section, by its key, to verify it and to put the verdict back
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
		await verifyAndRetry({
			ask,
			context,
			slots,
			checks: check,
			// The other activities of the concept an activity belongs to
			siblingTypes: (slot) =>
				result.concepts
					.find((c) => c.activities.includes(slot.element as Element<ActivityAnswer>))
					?.activities.filter((a) => a !== slot.element)
					.map((a) => a.answer.type) ?? [],
			report,
		});
		return result;
	};

	const wanted = o.only ? sections.filter((s) => o.only?.includes(s.number)) : sections;
	const done = new Set(work.sections());
	const todo = wanted.filter((s) => !done.has(s.number));
	if (done.size > 0 && todo.length < wanted.length)
		log(`Se retoma la ejecución: ${wanted.length - todo.length} apartados ya estaban hechos.`);
	await runSections(todo, o.concurrency, report, async (s) => {
		work.writeSection(s.number, await processSection(s));
	});
	work.saveRun();

	const results = sections.map((s) => work.readSection<SectionResult>(s.number));
	report.missing = sections.filter((_, i) => !results[i]).map((s) => `${s.number} ${s.title}`);
	if (report.stopped || report.only || report.missing.length > 0) {
		countAll(
			report,
			id,
			results.filter((r): r is SectionResult => r !== null),
		);
		return report;
	}

	// Course and module only when missing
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

	const name = `${unitPrefix(o.unit)}${slug(structure.unit_title)}`;
	const all = results as SectionResult[];
	const written = writeUnit({
		contentRoot: o.contentRoot,
		course: o.course,
		module: o.module,
		existing,
		name,
		files: o.files,
		build: (dir) => {
			mkdirSync(join(dir, "sections"), { recursive: true });
			mkdirSync(join(dir, "concepts"), { recursive: true });
			writeFileSync(
				join(dir, "unit.yaml"),
				metaFile({
					id,
					number: o.unit,
					title: structure.unit_title,
					material: { file: o.pdfName, sha256 },
					generation: {
						model: o.generator.models.generate,
						verifier: o.generator.models.verify,
						...(o.generator.claudeCode ? { claude_code: o.generator.claudeCode } : {}),
						...(o.generator.sdk ? { sdk: o.generator.sdk } : {}),
						pipeline: o.generator.pipeline,
						date: o.now.toISOString().slice(0, 10),
					},
				}),
			);
			writeSections(dir, id, all);
		},
	});
	countAll(report, id, all);
	if (written.problems.length > 0 || written.error) {
		report.problems = written.problems;
		if (written.error) report.problems.push({ file: name, message: written.error });
		return report;
	}
	report.written = true;
	report.unitDir = `${o.course}/${o.module}/${name}`;
	report.leftover = written.leftover;
	work.remove();
	return report;
}

/** The concept file names of the unit, in order, the same every time they are computed. */
function conceptNames(id: string, results: readonly SectionResult[]): string[][] {
	const taken = new Set<string>();
	return results.map((r) =>
		r.concepts.map(({ concept }) => {
			let name = slug(concept.answer.name) || "concepto";
			for (let n = 2; taken.has(`${id}/${name}`); n++) name = `${slug(concept.answer.name)}-${n}`;
			taken.add(`${id}/${name}`);
			return name;
		}),
	);
}

/** The id of each activity of a concept: its type and its number among those of its type. */
function activityIds(cid: string, activities: readonly Element<ActivityAnswer>[]): string[] {
	const perType = new Map<string, number>();
	return activities.map((a) => {
		const n = (perType.get(a.answer.type) ?? 0) + 1;
		perType.set(a.answer.type, n);
		return `${cid}/${a.answer.type}-${n}`;
	});
}

function writeSections(dir: string, id: string, results: readonly SectionResult[]): void {
	const names = conceptNames(id, results);
	results.forEach((r, ri) => {
		const sid = sectionId(id, r.context.number);
		writeFileSync(
			join(dir, "sections", `${r.context.number.replaceAll(".", "-")}-${slug(r.context.title)}.md`),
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
			const name = names[ri]?.[i] as string;
			const cid = `${id}/${name}`;
			const ids = activityIds(cid, activities);
			writeFileSync(
				join(dir, "concepts", `${name}.yaml`),
				conceptFile({
					id: cid,
					section: sid,
					order: i + 1,
					name: concept.answer.name,
					definition: concept.answer.definition,
					status: concept.status,
					source: concept.source,
					review: concept.review,
					activities: activities.map((a, j) => ({
						id: ids[j] as string,
						type: a.answer.type,
						status: a.status,
						source: a.source,
						review: a.review,
						data: a.answer.data,
					})),
				}),
			);
		});
	});
}

/** Counts every element by its state and lists what stayed in draft, with its reasons. */
function countAll(report: IngestReport, id: string, results: readonly SectionResult[]): void {
	const names = conceptNames(id, results);
	const count = (key: keyof IngestReport["counts"], e: Element<unknown>, eid: string) => {
		report.counts[key][e.status]++;
		if (e.status === "draft") report.rejected.push({ id: eid, reasons: e.review.reasons });
	};
	results.forEach((r, ri) => {
		count("sections", r.lesson as Element<unknown>, sectionId(id, r.context.number));
		r.concepts.forEach(({ concept, activities }, i) => {
			const cid = `${id}/${names[ri]?.[i]}`;
			count("concepts", concept as Element<unknown>, cid);
			const ids = activityIds(cid, activities);
			activities.forEach((a, j) => {
				count("activities", a as Element<unknown>, ids[j] as string);
			});
		});
	});
}

const thousands = (n: number) => n.toLocaleString("es-ES");
const dollars = (n: number) =>
	`${n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;

/** The report of a run, in Spanish and in Markdown, with what needs attention first: it goes into the PR description. */
export function formatReport(r: IngestReport): string {
	const title = r.mode === "add-activities" ? "Actividades nuevas de la unidad" : "Ingesta de la unidad";
	const lines: string[] = [`## ${title} ${r.unitId}`, ""];
	if (r.workDiscarded)
		lines.push(`Se descartó el trabajo de una ejecución anterior: ${r.workDiscarded}.`, "");
	if (r.stopped) {
		lines.push("### Parada antes de terminar", "", `Motivo: ${r.stopped.reason}`);
		if (r.stopped.resetsAt) lines.push(`Se repone: ${r.stopped.resetsAt}.`);
		lines.push("", `Lo hecho está guardado. Para seguir: \`${r.resumeCommand}\``, "");
	}
	if (r.only)
		lines.push(
			`### Solo los apartados ${r.only.join(", ")}`,
			"",
			"La unidad no se escribe hasta tener todos sus apartados; lo generado queda guardado para la ejecución completa.",
			"",
		);
	else if (!r.written && r.missing.length > 0) {
		lines.push(`### Sin escribir: faltan ${r.missing.length} apartados`, "");
		for (const m of r.missing) lines.push(`- ${m}`);
		lines.push("", `La unidad del repo no ha cambiado. Para seguir: \`${r.resumeCommand}\``, "");
	}
	if (r.problems.length > 0) {
		lines.push("### El contenido no valida: no se ha escrito", "");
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
	lines.push("", "### Generado", "", "| | En `reviewed` | En `draft` |", "| --- | --- | --- |");
	if (r.mode === "generate")
		lines.push(
			`| Apartados | ${c.sections.reviewed} | ${c.sections.draft} |`,
			`| Conceptos | ${c.concepts.reviewed} | ${c.concepts.draft} |`,
		);
	lines.push(`| Actividades | ${c.activities.reviewed} | ${c.activities.draft} |`);
	lines.push(...formatConsumption(r));
	if (r.written && r.unitDir) lines.push("", `Archivos en \`apps/web/content/${r.unitDir}\`.`);
	if (r.leftover) lines.push("", `No se pudo borrar la unidad anterior: borra a mano \`${r.leftover}\`.`);
	return lines.join("\n");
}

function formatConsumption(r: IngestReport): string[] {
	const lines = [
		"",
		"### Consumo",
		"",
		r.billing.batch
			? "Coste estimado con los precios de la API de lotes; la factura real está en la Claude Console."
			: "Coste equivalente a los precios de la API, para comparar: con la suscripción no se paga por token.",
		"",
		"| Modelo | Entrada | Escritura en caché | Lectura de caché | Salida | Coste |",
		"| --- | --- | --- | --- | --- | --- |",
	];
	let total = 0;
	let unknownPrice = false;
	const sum = { ...NO_USAGE };
	for (const [model, u] of Object.entries(r.consumption.byModel)) {
		const cost = costOf(model, u, r.billing);
		if (cost === null) unknownPrice = true;
		else total += cost;
		for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += u[k];
		lines.push(
			`| ${model} | ${thousands(u.input_tokens)} | ${thousands(u.cache_creation_input_tokens)} | ${thousands(u.cache_read_input_tokens)} | ${thousands(u.output_tokens)} | ${cost === null ? "sin precio" : dollars(cost)} |`,
		);
	}
	lines.push(
		`| **Total** | ${thousands(sum.input_tokens)} | ${thousands(sum.cache_creation_input_tokens)} | ${thousands(sum.cache_read_input_tokens)} | ${thousands(sum.output_tokens)} | ${dollars(total)}${unknownPrice ? " y lo que no tiene precio" : ""} |`,
	);
	lines.push(...formatCalls(r.calls));
	if (r.consumption.unknownCalls > 0)
		lines.push("", `${r.consumption.unknownCalls} llamadas no dieron su consumo: no están en la tabla.`);
	return lines;
}

const TASK_NAMES: Record<string, string> = {
	convert: "Conversión",
	structure: "Estructura",
	generate: "Generación",
	verify: "Verificación",
};

/** The calls of this run by task and model: how many, how many gave a valid answer, their tokens and their time. */
function formatCalls(calls: readonly CallRecord[]): string[] {
	if (calls.length === 0) return [];
	const groups = new Map<string, CallRecord[]>();
	for (const c of calls)
		groups.set(`${c.task}|${c.model}`, [...(groups.get(`${c.task}|${c.model}`) ?? []), c]);
	const lines = [
		"",
		"Llamadas de esta ejecución:",
		"",
		"| Tarea | Modelo | Llamadas | Válidas | Entrada | Escritura en caché | Lectura de caché | Salida | Segundos |",
		"| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
	];
	for (const [key, group] of groups) {
		const [task, model] = key.split("|") as [string, string];
		const sum = (k: keyof typeof NO_USAGE) =>
			thousands(group.reduce((n, c) => n + (c.usage?.[k] ?? 0), 0));
		lines.push(
			`| ${TASK_NAMES[task] ?? task} | ${model} | ${group.length} | ${group.filter((c) => c.valid).length} | ${sum("input_tokens")} | ${sum("cache_creation_input_tokens")} | ${sum("cache_read_input_tokens")} | ${sum("output_tokens")} | ${group.reduce((n, c) => n + c.seconds, 0)} |`,
		);
	}
	return lines;
}
