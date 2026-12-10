import { describe, expect, it } from "vitest";
import {
	addUsage,
	costOf,
	DEFAULT_MODELS,
	emptyConsumption,
	mergeConsumption,
	modelsFor,
	type Usage,
} from "../src/models";

const usage = (input: number, write: number, read: number, output: number): Usage => ({
	input_tokens: input,
	cache_creation_input_tokens: write,
	cache_read_input_tokens: read,
	output_tokens: output,
});

describe("modelsFor", () => {
	it("gives Sonnet for the mechanical tasks and Opus for generating and verifying by default", () => {
		expect(modelsFor({})).toEqual({
			convert: "claude-sonnet-5-5",
			structure: "claude-sonnet-5-5",
			generate: "claude-opus-5-5",
			verify: "claude-opus-5-5",
		});
		expect(modelsFor({})).toEqual(DEFAULT_MODELS);
	});

	it("takes the model of a task from its variable, ignoring an empty one", () => {
		const models = modelsFor({ ITER_MODEL_GENERATE: "claude-opus-5", ITER_MODEL_VERIFY: "  " });
		expect(models.generate).toBe("claude-opus-5");
		expect(models.verify).toBe("claude-opus-5-5");
	});
});

describe("costOf", () => {
	it("prices input, cache writes, cache reads and output", () => {
		// 1M input at $4, 1M written at 1.25x, 1M read at $0.20, 1M output at $20
		expect(costOf("claude-opus-5-5", usage(1e6, 1e6, 1e6, 1e6), { batch: false, cacheTtl: "5m" })).toBe(
			4 + 5 + 0.2 + 20,
		);
	});

	it("doubles the input price for one-hour cache writes and halves everything in a batch", () => {
		expect(costOf("claude-opus-5-5", usage(0, 1e6, 0, 0), { batch: false, cacheTtl: "1h" })).toBe(8);
		expect(costOf("claude-sonnet-5-5", usage(1e6, 0, 0, 1e6), { batch: true, cacheTtl: "1h" })).toBe(6);
	});

	it("gives null for a model without a price, instead of failing", () => {
		expect(costOf("claude-futuro-9", usage(1, 1, 1, 1), { batch: false, cacheTtl: "5m" })).toBeNull();
	});
});

describe("addUsage", () => {
	it("adds calls up by model and counts the calls without usage", () => {
		const c = emptyConsumption();
		addUsage(c, "claude-opus-5-5", usage(10, 20, 30, 40));
		addUsage(c, "claude-opus-5-5", usage(1, 2, 3, 4));
		addUsage(c, "claude-sonnet-5-5", null);
		expect(c).toEqual({ byModel: { "claude-opus-5-5": usage(11, 22, 33, 44) }, unknownCalls: 1 });
		const total = emptyConsumption();
		mergeConsumption(total, c);
		mergeConsumption(total, c);
		expect(total).toEqual({ byModel: { "claude-opus-5-5": usage(22, 44, 66, 88) }, unknownCalls: 2 });
	});
});
