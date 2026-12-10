// The only place that talks to a model (content-model-and-ingest, decision 7). The pipeline sees a function that takes
// a prompt and a JSON Schema and gives back JSON; the tests pass a fake one, because a test never calls a model.
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

/** A call to the model: the prompt and the JSON Schema of the answer. */
export type ModelRequest = { prompt: string; schema: Record<string, unknown> };

/** The model as the pipeline sees it: a request in, JSON out. */
export type Model = (request: ModelRequest) => Promise<unknown>;

/** The model every call uses: fixed, so that two runs can be compared. */
export const MODEL_ID = "claude-opus-5-5";

/**
 * Arguments of `claude -p` for one call: only the Read tool, no MCP servers, no settings files (the user's could add
 * tools or hooks), file tools confined to the working folder, and the answer checked against `schema`.
 */
export function claudeArgs(schema: Record<string, unknown>): string[] {
	return [
		"-p",
		"--restricted",
		"--strict-mcp-config",
		"--disable-slash-commands",
		"--no-session-persistence",
		"--tools",
		"Read",
		"--model",
		MODEL_ID,
		"--output-format",
		"json",
		"--json-schema",
		JSON.stringify(schema),
	];
}

/** Version of the installed Claude Code, for the generation metadata. */
export function claudeVersion(): string {
	const r = spawnSync("claude", ["--version"], { encoding: "utf8" });
	return r.status === 0 ? r.stdout.trim().split(/\s/)[0] || "desconocida" : "desconocida";
}

/**
 * The real model: `claude -p` run in a temporary folder that holds only a copy of the PDF, which the prompt names by
 * its file name. The prompt goes in through stdin.
 */
export function claudeModel(pdf: string): { model: Model; pdfName: string; dispose: () => void } {
	const dir = mkdtempSync(join(tmpdir(), "iter-ingest-"));
	const pdfName = basename(pdf);
	copyFileSync(pdf, join(dir, pdfName));

	const model: Model = ({ prompt, schema }) =>
		new Promise((resolvePromise, reject) => {
			const child = spawn("claude", claudeArgs(schema), {
				cwd: dir,
				// No shell: the schema goes as one argument, never through a command line that something could parse
				stdio: ["pipe", "pipe", "pipe"],
			});
			let out = "";
			let err = "";
			child.stdout.on("data", (d) => {
				out += d;
			});
			child.stderr.on("data", (d) => {
				err += d;
			});
			child.on("error", reject);
			child.on("close", (code) => {
				try {
					const result = JSON.parse(out) as {
						is_error?: boolean;
						structured_output?: unknown;
						result?: unknown;
					};
					if (code !== 0 || result.is_error || result.structured_output === undefined)
						reject(
							new Error(
								`claude -p falló (código ${code}): ${String(result.result ?? err).slice(0, 500)}`,
							),
						);
					else resolvePromise(result.structured_output);
				} catch {
					reject(
						new Error(
							`claude -p no devolvió JSON (código ${code}): ${(err || out).slice(0, 500)}`,
						),
					);
				}
			});
			child.stdin.end(prompt);
		});

	return { model, pdfName, dispose: () => rmSync(dir, { recursive: true, force: true }) };
}
