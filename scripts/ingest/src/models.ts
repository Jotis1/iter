// Which model does each task, what each model costs at API prices and how much a run used (ingest-api, decisions 5
// and 11). The prices only estimate: the real bill is in the Claude Console, and with the subscription nothing is paid
// per token.

/** The tasks of the ingest that call a model. A retry is a generation. */
export const TASKS = ["convert", "structure", "generate", "verify"] as const;
export type Task = (typeof TASKS)[number];

/** The model each task uses when its variable is not set. */
export const DEFAULT_MODELS: Record<Task, string> = {
	convert: "claude-sonnet-5-5",
	structure: "claude-sonnet-5-5",
	generate: "claude-opus-5-5",
	verify: "claude-opus-5-5",
};

/** The variable that changes the model of each task, in scripts/ingest/.env. */
export const MODEL_VARIABLES: Record<Task, string> = {
	convert: "ITER_MODEL_CONVERT",
	structure: "ITER_MODEL_STRUCTURE",
	generate: "ITER_MODEL_GENERATE",
	verify: "ITER_MODEL_VERIFY",
};

/** The model of each task: its variable when set, or the default. */
export function modelsFor(env: Record<string, string | undefined>): Record<Task, string> {
	return Object.fromEntries(
		TASKS.map((t) => [t, env[MODEL_VARIABLES[t]]?.trim() || DEFAULT_MODELS[t]]),
	) as Record<Task, string>;
}

/** The effort each task asks for: thinking where it matters, less where the task is mechanical. */
export const EFFORT: Record<Task, "medium" | "high"> = {
	convert: "medium",
	structure: "medium",
	generate: "high",
	verify: "high",
};

/** API list prices in dollars per million tokens: input, output and cache read. */
type Price = { input: number; output: number; cacheRead: number };

export const PRICES: Record<string, Price> = {
	"claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
	"claude-opus-5": { input: 5, output: 25, cacheRead: 0.5 },
	"claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
	"claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2 },
	"claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
	"claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2 },
};

/** The tokens of one call, as the API and `claude -p` give them. */
export type Usage = {
	input_tokens: number;
	cache_creation_input_tokens: number;
	cache_read_input_tokens: number;
	output_tokens: number;
};

export const NO_USAGE: Usage = {
	input_tokens: 0,
	cache_creation_input_tokens: 0,
	cache_read_input_tokens: 0,
	output_tokens: 0,
};

/** The usage of a run, by model, and how many calls gave none. */
export type Consumption = { byModel: Record<string, Usage>; unknownCalls: number };

export const emptyConsumption = (): Consumption => ({ byModel: {}, unknownCalls: 0 });

/** Adds the usage of one call to `c`; a call without usage only counts as unknown. */
export function addUsage(c: Consumption, model: string, usage: Usage | null): void {
	if (!usage) {
		c.unknownCalls++;
		return;
	}
	const sum = c.byModel[model] ?? { ...NO_USAGE };
	for (const key of Object.keys(NO_USAGE) as (keyof Usage)[]) sum[key] += usage[key] ?? 0;
	c.byModel[model] = sum;
}

/** Adds every model of `from` to `into`. */
export function mergeConsumption(into: Consumption, from: Consumption): void {
	for (const [model, usage] of Object.entries(from.byModel)) addUsage(into, model, usage);
	into.unknownCalls += from.unknownCalls;
}

/** How a call was billed, which changes its price. */
export type Billing = { batch: boolean; cacheTtl: "5m" | "1h" };

/**
 * The cost at API prices of `usage` on `model`, in dollars, or `null` for a model without a price. Writing to the cache
 * costs 1.25 times the input (2 times with the one-hour TTL); a batch costs half.
 */
export function costOf(model: string, usage: Usage, billing: Billing): number | null {
	const price = PRICES[model];
	if (!price) return null;
	const write = billing.cacheTtl === "1h" ? 2 : 1.25;
	const dollars =
		(usage.input_tokens * price.input +
			usage.cache_creation_input_tokens * price.input * write +
			usage.cache_read_input_tokens * price.cacheRead +
			usage.output_tokens * price.output) /
		1_000_000;
	return billing.batch ? dollars / 2 : dollars;
}
