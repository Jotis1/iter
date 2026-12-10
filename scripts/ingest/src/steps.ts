// What a full generation and adding activities share (ingest-api): calls with their usage, a pool that stops, the
// checks of each element, the verification with its one retry and the writing of a unit in two phases.
import { cpSync, existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { type ContentProblem, loadContent, validateActivityData } from "me.jotis.iter.content";
import type { z } from "zod";
import { type Model, ModelUnavailable } from "./model";
import { addUsage, type Billing, type Consumption, type Task, type Usage } from "./models";
import { checkQuote } from "./pdf";
import {
	type ActivityAnswer,
	jsonSchemaOf,
	plainTypography,
	regenerationPrompt,
	type SectionContext,
	type VerifyItem,
	verificationAnswer,
	verificationPrompt,
} from "./prompts";

export type Status = "draft" | "reviewed";
export type Review = { verdict: "approved" | "rejected"; reasons: string[] };
export type Source = { file: string; page: number; quote_sha256: string };

/** An element after verification: what was generated, its source, its state and its last verdict. */
export type Element<T> = { answer: T; source: Source; status: Status; review: Review };

export const approved = (): Review => ({ verdict: "approved", reasons: [] });

/** Why a run stopped before the end, and when the limit resets if known. */
export type Stop = { reason: string; resetsAt: string | null };

/** What one run did: counts, rejections with reasons, discards, what is missing, why it stopped and what it used. */
export type IngestReport = {
	mode: "generate" | "add-activities";
	unitId: string;
	unitDir: string | null;
	/** Whether the unit was written to the repo. */
	written: boolean;
	counts: Record<"sections" | "concepts" | "activities", { reviewed: number; draft: number }>;
	rejected: { id: string; reasons: string[] }[];
	discarded: { where: string; reason: string }[];
	aborted: { section: string; reason: string }[];
	/** Sections the unit still needs before it can be written. */
	missing: string[];
	/** The sections asked for with `--sections`; the run then only fills the working folder. */
	only: string[] | null;
	stopped: Stop | null;
	problems: ContentProblem[];
	/** A folder the run could not delete, to delete by hand. */
	leftover: string | null;
	consumption: Consumption;
	billing: Billing;
	/** The command that goes on with this run. */
	resumeCommand: string;
	/** Why the work of an earlier run was thrown away, if it was. */
	workDiscarded: string | null;
	/** Every call of this run, in order. */
	calls: CallRecord[];
};

export function emptyReport(
	mode: IngestReport["mode"],
	unitId: string,
	consumption: Consumption,
	billing: Billing,
	resumeCommand: string,
): IngestReport {
	return {
		mode,
		unitId,
		unitDir: null,
		written: false,
		counts: {
			sections: { reviewed: 0, draft: 0 },
			concepts: { reviewed: 0, draft: 0 },
			activities: { reviewed: 0, draft: 0 },
		},
		rejected: [],
		discarded: [],
		aborted: [],
		missing: [],
		only: null,
		stopped: null,
		problems: [],
		leftover: null,
		consumption,
		billing,
		resumeCommand,
		workDiscarded: null,
		calls: [],
	};
}

/** The parts of a request that are the same in every call of a run. */
export type Base = { system: string; material: string | null; pdf?: string };

export type Ask = <T>(task: Task, schema: z.ZodType<T>, prompt: string, base?: Partial<Base>) => Promise<T>;

/**
 * Asks the model and checks the answer against its schema; a wrong answer or a failed call is retried once. A model
 * that cannot be used is not retried: the run stops. Every call adds its usage to `consumption`.
 */
/** One call to the model, for the report: which task, which model, what it used, whether its answer was valid. */
export type CallRecord = { task: Task; model: string; usage: Usage | null; valid: boolean; seconds: number };

export function makeAsk(
	model: Model,
	consumption: Consumption,
	base: Base,
	onCall: (call: CallRecord) => void = () => {},
): Ask {
	return async <T>(task: Task, schema: z.ZodType<T>, prompt: string, over: Partial<Base> = {}) => {
		// The API wants an object at the root of the schema; an activity is an `anyOf`, so it goes inside `value`
		const inner = jsonSchemaOf(schema);
		const wrapped = inner.type !== "object";
		const json = wrapped
			? {
					type: "object",
					properties: { value: inner },
					required: ["value"],
					additionalProperties: false,
				}
			: inner;
		const { system, material, pdf } = { ...base, ...over };
		let last = "";
		for (let attempt = 0; attempt < 2; attempt++) {
			const started = Date.now();
			try {
				const answer = await model({
					task,
					system,
					material,
					prompt,
					schema: json,
					...(pdf ? { pdf } : {}),
				});
				addUsage(consumption, answer.model, answer.usage);
				const raw = answer.data;
				const parsed = schema.safeParse(wrapped ? (raw as { value?: unknown } | null)?.value : raw);
				onCall({
					task,
					model: answer.model,
					usage: answer.usage,
					valid: parsed.success,
					seconds: Math.round((Date.now() - started) / 1000),
				});
				if (parsed.success) return plainTypography(parsed.data);
				last = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
			} catch (error) {
				if (error instanceof ModelUnavailable) throw error;
				last = error instanceof Error ? error.message : String(error);
			}
		}
		throw new Error(`la respuesta del modelo no fue válida dos veces (${last})`);
	};
}

/**
 * Runs `task` over `items` with at most `limit` at a time. Stops taking new items once `stopped()` is true; the ones
 * already running finish.
 */
export async function pool<T>(
	items: readonly T[],
	limit: number,
	task: (item: T) => Promise<void>,
	stopped: () => boolean,
): Promise<void> {
	let next = 0;
	const worker = async () => {
		while (next < items.length && !stopped()) await task(items[next++] as T);
	};
	await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
}

/**
 * Runs the sections through `process` and records how each one ends. A model that cannot be used stops the run; so do
 * two sections in a row that fail with the same error, which is how an unknown limit message shows up.
 */
export async function runSections<T extends { number: string; title: string }>(
	sections: readonly T[],
	concurrency: number,
	report: IngestReport,
	process: (s: T) => Promise<void>,
): Promise<void> {
	let lastReason: string | null = null;
	await pool(
		sections,
		concurrency,
		async (s) => {
			try {
				await process(s);
				lastReason = null;
			} catch (error) {
				if (error instanceof ModelUnavailable) {
					report.stopped ??= { reason: error.message, resetsAt: error.resetsAt };
					return;
				}
				const reason = error instanceof Error ? error.message : String(error);
				report.aborted.push({ section: `${s.number} ${s.title}`, reason });
				if (reason === lastReason)
					report.stopped ??= {
						reason: `dos apartados seguidos fallaron con el mismo error: ${reason}`,
						resetsAt: null,
					};
				lastReason = reason;
			}
		},
		() => report.stopped !== null,
	);
}

/** The checks of each generated element, which note what they discard in the report. */
export function checks(report: IngestReport, pages: readonly string[], file: string) {
	return {
		/** The source of an answer when its quote is on its page, or `null` after noting the discard. */
		sourceOf(where: string, ref: { quote: string; page: number }): Source | null {
			const sha = checkQuote(pages, ref);
			if (sha === null) {
				// Where the quote is, if it is anywhere: a wrong page and an invented quote are not the same failure
				const other = pages.findIndex(
					(_, i) => i + 1 !== ref.page && checkQuote(pages, { ...ref, page: i + 1 }),
				);
				const short = ref.quote.length > 90 ? `${ref.quote.slice(0, 90)}...` : ref.quote;
				report.discarded.push({
					where,
					reason:
						other >= 0
							? `la cita está en la página ${other + 1}, no en la ${ref.page}`
							: `la cita no está en el PDF («${short}»)`,
				});
				return null;
			}
			return { file, page: ref.page, quote_sha256: sha };
		},
		/** Whether an activity's data passes its type, noting the discard when it does not. */
		validActivity(where: string, a: ActivityAnswer): boolean {
			const problems = validateActivityData(a.type, a.data);
			if (problems.length > 0)
				report.discarded.push({
					where,
					reason: problems.map((p) => `${p.field}: ${p.message}`).join("; "),
				});
			return problems.length === 0;
		},
		// The activities of a concept are of different types (specs/content-ingest, «Generación por unidad»): the first
		// one stays and a later one of the same type is discarded, like an element whose quote is not on its page
		repeatsType(where: string, type: string, others: readonly string[]): boolean {
			if (!others.includes(type)) return false;
			report.discarded.push({
				where,
				reason: `repite el tipo «${type}» de otra actividad del concepto`,
			});
			return true;
		},
	};
}

export type Checks = ReturnType<typeof checks>;

/** An element to verify: what the verifier sees, the element it belongs to and the schema to regenerate it. */
export type Slot = { item: VerifyItem; element: Element<unknown>; schema: z.ZodType<unknown> };

/**
 * Verifies the slots, regenerates once each rejected one with the reasons, checks it and verifies it again
 * (specs/content-ingest, «Verificación con contexto limpio», «Un reintento»). Changes the elements in place.
 * `siblingTypes` gives the types of the other activities of an activity's concept.
 */
export async function verifyAndRetry(o: {
	ask: Ask;
	context: SectionContext;
	/** More context for the verifier, such as the concepts when adding activities. */
	verifierContext?: string;
	slots: readonly Slot[];
	checks: Checks;
	siblingTypes: (slot: Slot) => string[];
	report: IngestReport;
}): Promise<void> {
	const at = `apartado ${o.context.number}`;
	const verify = async (batch: readonly Slot[]) => {
		const answer = await o.ask(
			"verify",
			verificationAnswer,
			verificationPrompt(
				o.context,
				batch.map((b) => b.item),
				o.verifierContext,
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

	if (o.slots.length === 0) return;
	const first = await verify(o.slots);
	const retry: Slot[] = [];
	o.slots.forEach((slot, i) => {
		const review = first[i] as Review;
		slot.element.review = review;
		slot.element.status = review.verdict === "approved" ? "reviewed" : "draft";
		if (review.verdict === "rejected") retry.push(slot);
	});

	const regenerated: { slot: Slot; fresh: Slot }[] = [];
	for (const slot of retry) {
		const where = `${at}, ${slot.item.kind} ${slot.item.key} (reintento)`;
		try {
			const fresh = (await o.ask(
				"generate",
				slot.schema,
				regenerationPrompt(o.context, slot.item, slot.element.review.reasons),
			)) as { quote: string; page: number };
			const activity = slot.item.kind === "actividad";
			if (activity && !o.checks.validActivity(where, fresh as ActivityAnswer)) continue;
			if (activity && o.checks.repeatsType(where, (fresh as ActivityAnswer).type, o.siblingTypes(slot)))
				continue;
			const source = o.checks.sourceOf(where, fresh);
			if (!source) continue;
			const { concepto } = slot.item.content as { concepto?: string };
			const content = activity ? { concepto, ...fresh } : fresh;
			regenerated.push({
				slot,
				fresh: {
					...slot,
					item: { ...slot.item, content },
					element: { ...slot.element, answer: fresh, source },
				},
			});
		} catch (error) {
			if (error instanceof ModelUnavailable) throw error;
			o.report.discarded.push({
				where,
				reason: error instanceof Error ? error.message : String(error),
			});
		}
	}
	if (regenerated.length === 0) return;
	const second = await verify(regenerated.map((r) => r.fresh));
	regenerated.forEach(({ slot, fresh }, i) => {
		const review = second[i] as Review;
		// The new version goes into the element the section holds
		slot.element.answer = fresh.element.answer;
		slot.element.source = fresh.element.source;
		slot.element.review = review;
		slot.element.status = review.verdict === "approved" ? "reviewed" : "draft";
	});
}

/** The file operations the two-phase write uses; the tests replace them to make one fail. */
export type FileOps = { rename: (from: string, to: string) => void; remove: (path: string) => void };

export const REAL_FILES: FileOps = {
	rename: renameSync,
	remove: (path) => rmSync(path, { recursive: true, force: true }),
};

/**
 * Writes a unit in two phases (ingest-api, decision 8): builds it in a sibling folder, validates it, moves the old
 * unit aside, puts the new one in its place and only then deletes the old one. If moving fails, the old unit is put
 * back as it was. Returns the problems of the new unit, if any, in which case nothing changes.
 */
export function writeUnit(o: {
	contentRoot: string;
	course: string;
	module: string;
	/** The folder the unit has now, if it exists. */
	existing: string | null;
	/** The name of the new folder, such as `01-la-dinamica-social`. */
	name: string;
	build: (dir: string) => void;
	files?: FileOps;
}): { problems: ContentProblem[]; leftover: string | null; error: string | null } {
	const fs = o.files ?? REAL_FILES;
	const moduleDir = join(o.contentRoot, o.course, o.module);
	const staging = join(moduleDir, `.${o.name}.nueva`);
	REAL_FILES.remove(staging);
	o.build(staging);

	// The new unit alone, with its course and module, so that nothing else in the folder hides or adds problems
	const check = mkdtempSync(join(tmpdir(), "iter-ingest-check-"));
	let problems: ContentProblem[];
	try {
		cpSync(join(o.contentRoot, o.course, "course.yaml"), join(check, o.course, "course.yaml"));
		cpSync(join(moduleDir, "module.yaml"), join(check, o.course, o.module, "module.yaml"));
		cpSync(staging, join(check, o.course, o.module, o.name), { recursive: true });
		problems = loadContent(check).problems;
	} finally {
		rmSync(check, { recursive: true, force: true });
	}
	if (problems.length > 0) {
		REAL_FILES.remove(staging);
		return { problems, leftover: null, error: null };
	}

	const aside = o.existing ? join(moduleDir, `.${basename(o.existing)}.anterior`) : null;
	const target = join(moduleDir, o.name);
	try {
		if (o.existing && aside) {
			REAL_FILES.remove(aside);
			fs.rename(o.existing, aside);
		}
	} catch (error) {
		REAL_FILES.remove(staging);
		return {
			problems: [],
			leftover: null,
			error: `no se pudo apartar la unidad anterior: ${String(error)}`,
		};
	}
	try {
		fs.rename(staging, target);
	} catch (error) {
		if (o.existing && aside) fs.rename(aside, o.existing);
		REAL_FILES.remove(staging);
		return {
			problems: [],
			leftover: null,
			error: `no se pudo poner la unidad nueva en su sitio: ${String(error)}`,
		};
	}
	if (aside && existsSync(aside))
		try {
			fs.remove(aside);
		} catch {
			return { problems: [], leftover: aside, error: null };
		}
	return { problems: [], leftover: null, error: null };
}
