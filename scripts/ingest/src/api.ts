// The API model, with `--api` (ingest-api, decision 4): every call goes into a Message Batch, at half the price.
// Calls that arrive close together go into the same batch, so each phase of the pipeline (structure, generation,
// verification, retries) is one batch when the sections run at the same time. The id of each batch is kept in the
// working folder, so that a run that stops collects it later instead of sending it again.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import type {
	ContentBlockParam,
	MessageCreateParamsNonStreaming,
} from "@anthropic-ai/sdk/resources/messages/messages";
import { type Model, type ModelRequest, ModelUnavailable } from "./model";
import { EFFORT, type Task, type Usage } from "./models";
import { MATERIAL_HEADER } from "./prompts";
import { writeAtomic } from "./work";

/** The most tokens an answer may have: a section with its lesson, concepts and activities fits with room. */
export const MAX_TOKENS = 32_000;

/**
 * The request of one call, without sending it: its own system prompt, the material first with a one-hour cache
 * breakpoint, then what changes; adaptive thinking with the effort of the task; no tools; the answer checked against
 * the schema. The conversion gets the PDF as a document instead of the material.
 */
export function apiRequest(
	r: ModelRequest,
	model: string,
	pdfBase64?: string,
): MessageCreateParamsNonStreaming {
	const content: ContentBlockParam[] = [];
	if (pdfBase64)
		content.push({
			type: "document",
			source: { type: "base64", media_type: "application/pdf", data: pdfBase64 },
		});
	if (r.material !== null)
		content.push({
			type: "text",
			text: `${MATERIAL_HEADER}\n\n${r.material}`,
			cache_control: { type: "ephemeral", ttl: "1h" },
		});
	content.push({ type: "text", text: r.prompt });
	return {
		model,
		max_tokens: MAX_TOKENS,
		system: r.system,
		thinking: { type: "adaptive" },
		output_config: { effort: EFFORT[r.task], format: { type: "json_schema", schema: r.schema } },
		messages: [{ role: "user", content }],
	};
}

/** One result of a batch, as the API gives it, reduced to what the pipeline reads. */
export type BatchResult =
	| {
			type: "succeeded";
			message: {
				model: string;
				stop_reason: string | null;
				content: { type: string; text?: string }[];
				usage: Partial<Usage> & { input_tokens: number; output_tokens: number };
			};
	  }
	| { type: "errored"; error: { error?: { type?: string; message?: string } } }
	| { type: "canceled" }
	| { type: "expired" };

/** What the batches need of the client; the tests pass a fake one. */
export type BatchClient = {
	create(
		requests: { custom_id: string; params: MessageCreateParamsNonStreaming }[],
	): Promise<{ id: string }>;
	ended(id: string): Promise<boolean>;
	results(id: string): AsyncIterable<{ custom_id: string; result: BatchResult }>;
};

/** The client of the SDK, which reads the credentials of `ant auth login` or `ANTHROPIC_API_KEY`. */
export function sdkBatchClient(client: Anthropic = new Anthropic()): BatchClient {
	return {
		create: async (requests) => ({ id: (await client.messages.batches.create({ requests })).id }),
		ended: async (id) => (await client.messages.batches.retrieve(id)).processing_status === "ended",
		results: (id) => ({
			async *[Symbol.asyncIterator]() {
				for await (const r of await client.messages.batches.results(id))
					yield { custom_id: r.custom_id, result: r.result as unknown as BatchResult };
			},
		}),
	};
}

/** An error of the API that stops the run: credentials, permission or balance (ingest-api, decision 7). */
export function stopping(error: unknown): ModelUnavailable | null {
	if (error instanceof ModelUnavailable) return error;
	if (error instanceof Anthropic.CredentialsError)
		return new ModelUnavailable(
			"no hay credenciales de la API: inicia sesión con `ant auth login` o define ANTHROPIC_API_KEY",
		);
	if (!(error instanceof Anthropic.APIError)) return null;
	const what =
		error.status === 401
			? "las credenciales de la API no valen: inicia sesión con `ant auth login` o define ANTHROPIC_API_KEY"
			: error.status === 402
				? "la organización de la API no tiene saldo"
				: error.status === 403
					? "las credenciales de la API no tienen permiso para esto"
					: null;
	return what ? new ModelUnavailable(`${what} (${error.status})`) : null;
}

/** Checks the credentials with a call that costs nothing, before converting or generating anything. */
export async function checkCredentials(model: string, client: Anthropic = new Anthropic()): Promise<void> {
	try {
		await client.models.retrieve(model);
	} catch (error) {
		throw stopping(error) ?? error;
	}
}

/** A batch sent: its id and the hash of each request in it. */
type Saved = { id: string; hashes: string[] };

const hashOf = (params: MessageCreateParamsNonStreaming) =>
	createHash("sha256").update(JSON.stringify(params)).digest("hex").slice(0, 40);

/** The data of a result, or why it failed. A refusal is a failure of that call, not of the run. */
export function readResult(result: BatchResult): { data: unknown; model: string; usage: Usage } {
	if (result.type !== "succeeded")
		throw new Error(
			result.type === "errored"
				? `la API dio un error: ${result.error.error?.type ?? ""} ${result.error.error?.message ?? ""}`.trim()
				: `la petición del lote quedó ${result.type === "canceled" ? "cancelada" : "caducada"}`,
		);
	const m = result.message;
	if (m.stop_reason === "refusal") throw new Error("el modelo se negó a responder");
	if (m.stop_reason === "max_tokens") throw new Error("la respuesta se cortó por su longitud");
	const text = m.content.find((b) => b.type === "text")?.text;
	if (text === undefined) throw new Error("la respuesta no trae texto");
	return {
		data: JSON.parse(text),
		model: m.model,
		usage: {
			input_tokens: m.usage.input_tokens,
			cache_creation_input_tokens: m.usage.cache_creation_input_tokens ?? 0,
			cache_read_input_tokens: m.usage.cache_read_input_tokens ?? 0,
			output_tokens: m.usage.output_tokens,
		},
	};
}

/**
 * The API model. `workDir` is the working folder of the run, where `batches.json` keeps the batches sent; `wait`
 * is how long to gather calls before sending a batch, and `poll`, how often to ask whether it ended.
 */
export function batchModel(o: {
	client: BatchClient;
	models: Record<Task, string>;
	workDir: string;
	wait?: number;
	poll?: number;
	log?: (message: string) => void;
}): Model {
	const wait = o.wait ?? 2_000;
	const poll = o.poll ?? 30_000;
	const file = join(o.workDir, "batches.json");
	const saved = (): Saved[] =>
		existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Saved[]) : [];
	const save = (batches: Saved[]) => writeAtomic(file, JSON.stringify(batches, null, "\t"));

	type Pending = { hash: string; params: MessageCreateParamsNonStreaming; done: Deferred[] };
	type Deferred = { resolve: (r: BatchResult) => void; reject: (e: unknown) => void };
	let queue = new Map<string, Pending>();
	let scheduled = false;
	/** Results of batches already collected in this run, by hash. */
	const collected = new Map<string, BatchResult>();
	/** Batches being collected, by id, so that two calls do not collect the same one twice. */
	const collecting = new Map<string, Promise<void>>();

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	const collect = (id: string): Promise<void> => {
		let running = collecting.get(id);
		if (!running) {
			running = (async () => {
				while (!(await o.client.ended(id))) await sleep(poll);
				for await (const r of o.client.results(id)) collected.set(r.custom_id, r.result);
				save(saved().filter((b) => b.id !== id));
			})();
			collecting.set(id, running);
		}
		return running;
	};

	const send = async () => {
		const batch = queue;
		queue = new Map();
		scheduled = false;
		const items = [...batch.values()];
		try {
			const { id } = await o.client.create(items.map((p) => ({ custom_id: p.hash, params: p.params })));
			save([...saved(), { id, hashes: items.map((p) => p.hash) }]);
			o.log?.(`Lote ${id}: ${items.length} peticiones.`);
			await collect(id);
			for (const p of items) {
				const result = collected.get(p.hash);
				for (const d of p.done)
					result ? d.resolve(result) : d.reject(new Error("el lote no devolvió esta petición"));
			}
		} catch (error) {
			const stop = stopping(error) ?? error;
			for (const p of items) for (const d of p.done) d.reject(stop);
		}
	};

	const result = async (params: MessageCreateParamsNonStreaming): Promise<BatchResult> => {
		const hash = hashOf(params);
		const known = collected.get(hash);
		if (known) return known;
		// A batch of an earlier run that had this same request: collect it instead of sending it again
		const earlier = saved().find((b) => b.hashes.includes(hash));
		if (earlier) {
			try {
				await collect(earlier.id);
			} catch (error) {
				throw stopping(error) ?? error;
			}
			const r = collected.get(hash);
			if (r) return r;
		}
		return new Promise((resolve, reject) => {
			const pending = queue.get(hash) ?? { hash, params, done: [] };
			pending.done.push({ resolve, reject });
			queue.set(hash, pending);
			if (!scheduled) {
				scheduled = true;
				setTimeout(send, wait);
			}
		});
	};

	return async (r) => {
		const model = o.models[r.task];
		const pdf = r.pdf ? readFileSync(r.pdf).toString("base64") : undefined;
		const params = apiRequest(r, model, pdf);
		const got = await result(params);
		// A result is used once: a retry of the same request goes to the model again
		collected.delete(hashOf(params));
		return readResult(got);
	};
}
