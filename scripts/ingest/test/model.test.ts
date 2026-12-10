import { describe, expect, it } from "vitest";
import { claudeArgs, type ModelRequest, usageLimit, usageOf, userText } from "../src/model";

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

	it("gives no tools, its own system prompt, the model and the effort of the task", () => {
		const args = claudeArgs(request(), "claude-opus-5-5");
		expect(value(args, "--tools")).toBe("");
		expect(value(args, "--system-prompt")).toBe("Sistema.");
		expect(value(args, "--model")).toBe("claude-opus-5-5");
		expect(value(args, "--effort")).toBe("high");
		expect(args).toEqual(
			expect.arrayContaining(["--strict-mcp-config", "--no-session-persistence", "--restricted"]),
		);
	});

	it("gives only Read to the conversion", () => {
		const args = claudeArgs(request({ task: "convert", pdf: "u.pdf" }), "claude-sonnet-5-5");
		expect(value(args, "--tools")).toBe("Read");
		expect(value(args, "--effort")).toBe("medium");
	});
});

describe("the message", () => {
	it("puts the material first and the task after", () => {
		expect(userText(request())).toBe("Material de la unidad:\n\nMaterial.\n\nTarea.");
		expect(userText(request({ material: null }))).toBe("Tarea.");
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
	it("is the same up to the end of the material, whatever the task", () => {
		const a = userText(request({ prompt: "Tarea: genera el apartado 1." }));
		const b = userText(request({ task: "verify", prompt: "Eres el verificador." }));
		const end = "Material de la unidad:\n\nMaterial.".length;
		expect(a.slice(0, end)).toBe(b.slice(0, end));
		expect(claudeArgs(request(), "m").indexOf("--system-prompt")).toBe(
			claudeArgs(request({ task: "verify" }), "m").indexOf("--system-prompt"),
		);
	});
});
