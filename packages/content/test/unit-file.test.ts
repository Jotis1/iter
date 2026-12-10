import { describe, expect, it } from "vitest";
import { unitFileSchema } from "../src";

const unit = (generation: Record<string, unknown>) => ({
	id: "cis-01",
	number: 1,
	title: "La dinámica social",
	material: { file: "CIS_01.pdf", sha256: "a".repeat(64) },
	generation,
});

describe("the generation of a unit", () => {
	it("accepts a unit generated before ingest-api, with the Claude Code version", () => {
		const old = unit({
			model: "claude-opus-5-5",
			claude_code: "2.1.341",
			pipeline: "0.1.0",
			date: "2026-12-01",
		});
		expect(unitFileSchema.safeParse(old).success).toBe(true);
	});

	it("accepts a unit generated through the API, with the verifier and the SDK and no Claude Code", () => {
		const api = unit({
			model: "claude-opus-5-5",
			verifier: "claude-opus-5-5",
			sdk: "0.70.0",
			pipeline: "0.2.0",
			date: "2026-12-10",
		});
		expect(unitFileSchema.safeParse(api).success).toBe(true);
	});

	it("rejects a field it does not know", () => {
		const other = unit({ model: "m", pipeline: "0.2.0", date: "2026-12-10", tokens: 3 });
		expect(unitFileSchema.safeParse(other).success).toBe(false);
	});
});
