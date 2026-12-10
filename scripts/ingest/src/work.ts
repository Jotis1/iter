// The working folder of a run (ingest-api, decision 6): what each step finished, kept outside the repo next to the
// material, so that a run that stops can go on without calling the model again for what it already has.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Consumption, emptyConsumption } from "./models";

/** What makes two runs the same run: if any of it changes, the work done does not apply. */
export type RunKey = { mode: "generate" | "add-activities"; pdfSha256: string; pipeline: string };

/** The batches of the API sent and not yet collected are in batches.json, next to run.json (api.ts). */
export type RunInfo = RunKey & { consumption: Consumption };

/** Writes `text` to `path` through a temporary file, so that a cut never leaves half a file. */
export function writeAtomic(path: string, text: string): void {
	const tmp = `${path}.tmp`;
	writeFileSync(tmp, text);
	renameSync(tmp, path);
}

const fileOf = (number: string) => `${number}.json`;

export class Work {
	readonly dir: string;
	readonly run: RunInfo;

	private constructor(dir: string, run: RunInfo) {
		this.dir = dir;
		this.run = run;
	}

	/**
	 * Opens the working folder of a unit. Keeps what is there when it belongs to the same run, and starts again when
	 * the PDF, the mode or the version of the pipeline changed, or with `fresh`; `discarded` says why.
	 */
	static open(dir: string, key: RunKey, fresh: boolean): { work: Work; discarded: string | null } {
		let discarded: string | null = null;
		const runFile = join(dir, "run.json");
		if (existsSync(runFile)) {
			const run = JSON.parse(readFileSync(runFile, "utf8")) as RunInfo;
			const why = fresh
				? "se pidió empezar de cero"
				: run.pdfSha256 !== key.pdfSha256
					? "el PDF ha cambiado"
					: run.mode !== key.mode
						? "es de otro modo"
						: run.pipeline !== key.pipeline
							? "es de otra versión del pipeline"
							: null;
			if (why === null) return { work: new Work(dir, run), discarded: null };
			discarded = why;
			rmSync(dir, { recursive: true, force: true });
		} else if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
		mkdirSync(join(dir, "sections"), { recursive: true });
		const work = new Work(dir, { ...key, consumption: emptyConsumption() });
		work.saveRun();
		return { work, discarded };
	}

	saveRun(): void {
		writeAtomic(join(this.dir, "run.json"), JSON.stringify(this.run, null, "\t"));
	}

	readStructure<T>(): T | null {
		const path = join(this.dir, "structure.json");
		return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : null;
	}

	writeStructure(value: unknown): void {
		writeAtomic(join(this.dir, "structure.json"), JSON.stringify(value, null, "\t"));
	}

	readSection<T>(number: string): T | null {
		const path = join(this.dir, "sections", fileOf(number));
		return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : null;
	}

	/** Saves a finished section, and the consumption so far with it. */
	writeSection(number: string, value: unknown): void {
		writeAtomic(join(this.dir, "sections", fileOf(number)), JSON.stringify(value, null, "\t"));
		this.saveRun();
	}

	/** The numbers of the sections already saved. */
	sections(): string[] {
		return readdirSync(join(this.dir, "sections"))
			.filter((n) => n.endsWith(".json"))
			.map((n) => n.slice(0, -".json".length));
	}

	remove(): void {
		rmSync(this.dir, { recursive: true, force: true });
	}
}
