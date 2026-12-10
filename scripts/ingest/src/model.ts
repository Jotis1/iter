// The only place that talks to a model (ingest-api, decisions 2 and 3). The pipeline sees a function that takes a
// request and gives back JSON with its usage; the tests pass a fake one, because a test never calls a model. This file
// holds the subscription one (`claude -p`); the API one is in api.ts.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { EFFORT, type Task, type Usage } from "./models";
import { MATERIAL_HEADER } from "./prompts";

/**
 * A call to the model. `material` is the Markdown of the unit, the same in every call of a run; `pdf` is the path of
 * the PDF, only for the conversion, which is the only call that reads it.
 */
export type ModelRequest = {
	task: Task;
	system: string;
	material: string | null;
	prompt: string;
	schema: Record<string, unknown>;
	pdf?: string;
};

/** What a call gives back: the JSON, the model that answered and its usage, when known. */
export type ModelAnswer = { data: unknown; model: string; usage: Usage | null };

/** The model as the pipeline sees it. */
export type Model = (request: ModelRequest) => Promise<ModelAnswer>;

/**
 * The model cannot be used for now: the subscription hit its limit, the API has no balance or the credentials are not
 * valid. The run stops instead of trying again (ingest-api, decision 7).
 */
export class ModelUnavailable extends Error {
	/** When the limit resets, as the error gives it, if it does. */
	readonly resetsAt: string | null;

	constructor(message: string, resetsAt: string | null = null) {
		super(message);
		this.resetsAt = resetsAt;
	}
}

/**
 * The text of the user message: the material first and what changes after, so that every call of a run starts the
 * same way, in case the service reuses that prefix.
 */
export function userText(r: Pick<ModelRequest, "material" | "prompt">): string {
	return r.material === null ? r.prompt : `${MATERIAL_HEADER}\n\n${r.material}\n\n${r.prompt}`;
}

/**
 * Whether a `claude -p` error says that the subscription hit its usage limit, and when it resets. The pattern lives
 * here only, with its tests, in case Claude Code changes its wording.
 */
export function usageLimit(text: string): { resetsAt: string | null } | null {
	if (!/hit your (?:[\w-]+ )?limit|out of (?:usage )?credits|usage limit reached/i.test(text)) return null;
	// "resets 9:50pm (Europe/Madrid)", up to the next " x " separator or the end of the line
	const resets = /resets ([^\n]+?)(?: \S |\s*$)/im.exec(text);
	return { resetsAt: resets?.[1]?.trim() ?? null };
}

/**
 * Arguments of `claude -p` for one call: its own system prompt instead of Claude Code's, no tools (only the conversion
 * reads its PDF), no MCP servers, no settings files (the user's could add tools or hooks), the model and effort of the
 * task, and the answer checked against `schema`.
 */
export function claudeArgs(r: ModelRequest, model: string): string[] {
	return [
		"-p",
		"--restricted",
		"--strict-mcp-config",
		"--disable-slash-commands",
		"--no-session-persistence",
		"--system-prompt",
		r.system,
		"--tools",
		r.task === "convert" ? "Read" : "",
		"--model",
		model,
		"--effort",
		EFFORT[r.task],
		"--output-format",
		"json",
		"--json-schema",
		JSON.stringify(r.schema),
	];
}

/** Version of the installed Claude Code, for the generation metadata. */
export function claudeVersion(): string {
	const r = spawnSync("claude", ["--version"], { encoding: "utf8" });
	return r.status === 0 ? r.stdout.trim().split(/\s/)[0] || "desconocida" : "desconocida";
}

/** The usage in the JSON of `claude -p`, or `null` when it does not come. */
export function usageOf(result: { usage?: Partial<Usage> }): Usage | null {
	const u = result.usage;
	if (!u || typeof u.input_tokens !== "number" || typeof u.output_tokens !== "number") return null;
	return {
		input_tokens: u.input_tokens,
		cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0,
		cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
		output_tokens: u.output_tokens,
	};
}

/**
 * The subscription model: one `claude -p` per call, with the prompt through stdin. Only the conversion runs in a
 * temporary folder that holds a copy of the PDF; the other calls get no folder of their own to read.
 */
export function claudeModel(models: Record<Task, string>): Model {
	return (r) =>
		new Promise((resolvePromise, reject) => {
			const model = models[r.task];
			let dir: string | null = null;
			let prompt = userText(r);
			if (r.pdf) {
				dir = mkdtempSync(join(tmpdir(), "iter-ingest-"));
				copyFileSync(r.pdf, join(dir, basename(r.pdf)));
				prompt = `El PDF está en tu carpeta de trabajo como «${basename(r.pdf)}»: léelo con la herramienta Read, por partes si hace falta.\n\n${prompt}`;
			}
			const cwd = dir ?? tmpdir();
			const done = () => {
				if (dir) rmSync(dir, { recursive: true, force: true });
			};
			// No shell: the schema and the system prompt go as arguments, never through a command line something parses
			const child = spawn("claude", claudeArgs(r, model), { cwd, stdio: ["pipe", "pipe", "pipe"] });
			let out = "";
			let err = "";
			child.stdout.on("data", (d) => {
				out += d;
			});
			child.stderr.on("data", (d) => {
				err += d;
			});
			child.on("error", (error) => {
				done();
				reject(error);
			});
			child.on("close", (code) => {
				done();
				let result: {
					is_error?: boolean;
					structured_output?: unknown;
					result?: unknown;
					usage?: Partial<Usage>;
				};
				try {
					result = JSON.parse(out);
				} catch {
					const text = err || out;
					const limit = usageLimit(text);
					reject(
						limit
							? new ModelUnavailable(
									`límite de uso de la suscripción: ${text.trim().slice(0, 300)}`,
									limit.resetsAt,
								)
							: new Error(`claude -p no devolvió JSON (código ${code}): ${text.slice(0, 500)}`),
					);
					return;
				}
				if (code !== 0 || result.is_error || result.structured_output === undefined) {
					const text = String(result.result ?? err);
					const limit = usageLimit(text);
					reject(
						limit
							? new ModelUnavailable(
									`límite de uso de la suscripción: ${text.trim().slice(0, 300)}`,
									limit.resetsAt,
								)
							: new Error(`claude -p falló (código ${code}): ${text.slice(0, 500)}`),
					);
					return;
				}
				resolvePromise({ data: result.structured_output, model, usage: usageOf(result) });
			});
			child.stdin.end(prompt);
		});
}
