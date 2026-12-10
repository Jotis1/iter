import { describe, expect, it } from "vitest";
import { claudeArgs, type ModelRequest, systemText, usageLimit, usageOf } from "../src/model";

// LNG-005: the middle dot of Claude Code's message, written from its code point
const DOT = String.fromCodePoint(0xb7);

const request = (over: Partial<ModelRequest> = {}): ModelRequest => ({
	task: "generate",
	system: "Sistema.",
	material: "Material.",
	prompt: "Tarea.",
	schema: { type: "object" },
	...over,
});

describe("usageLimit", () => {
	it("recognises the subscription limit and when it resets", () => {
		const text = `You've hit your 5-hour limit ${DOT} resets 9:50pm (Europe/Madrid) ${DOT} out of usage credits`;
		expect(usageLimit(text)).toEqual({ resetsAt: "9:50pm (Europe/Madrid)" });
	});

	it("recognises a limit without a reset time", () => {
		expect(usageLimit("Claude AI usage limit reached")).toEqual({ resetsAt: null });
	});

	it("says nothing of other errors", () => {
		expect(usageLimit("ECONNRESET")).toBeNull();
		expect(usageLimit("the schema was not valid")).toBeNull();
	});
});

describe("claudeArgs", () => {
	const value = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

	it("gives no tools, its own system prompt from a file, the model and the effort of the task", () => {
		const args = claudeArgs(request(), "claude-sonnet-5-5", "sistema.md");
		expect(value(args, "--tools")).toBe("");
		expect(value(args, "--system-prompt-file")).toBe("sistema.md");
		expect(args).not.toContain("--system-prompt");
		expect(value(args, "--model")).toBe("claude-sonnet-5-5");
		expect(value(args, "--effort")).toBe("high");
		expect(args).toEqual(
			expect.arrayContaining(["--strict-mcp-config", "--no-session-persistence", "--restricted"]),
		);
	});
});

describe("the message", () => {
	it("puts the rules and the material in the system prompt, and leaves the task alone in the message", () => {
		expect(systemText(request())).toBe("Sistema.\n\nMaterial de la unidad:\n\nMaterial.");
		expect(systemText(request({ material: null }))).toBe("Sistema.");
	});

	it("reads the usage of claude -p, or none", () => {
		expect(usageOf({ usage: { input_tokens: 3, output_tokens: 4, cache_read_input_tokens: 5 } })).toEqual(
			{
				input_tokens: 3,
				cache_creation_input_tokens: 0,
				cache_read_input_tokens: 5,
				output_tokens: 4,
			},
		);
		expect(usageOf({})).toBeNull();
	});
});

describe("the prefix of every call", () => {
	it("is the same system prompt whatever the task, so that the cache keeps the material", () => {
		const a = systemText(request({ prompt: "Tarea: genera el apartado 1." }));
		const b = systemText(request({ task: "verify", prompt: "Eres el verificador." }));
		expect(a).toBe(b);
	});
});
