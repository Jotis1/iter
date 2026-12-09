import { describe, expect, it } from "vitest";
import { safeNext, signInPath } from "@/features/auth/next-path";

describe("safeNext", () => {
	it("keeps a path of Iter, with its query", () => {
		expect(safeNext("/home")).toBe("/home");
		expect(safeNext("/home?tab=repaso")).toBe("/home?tab=repaso");
	});

	it.each([
		["another origin", "https://evil.example/home"],
		["a protocol-relative URL", "//evil.example"],
		["a backslash that browsers read as //", "/\\evil.example"],
		["a script", "javascript:alert(1)"],
		["a relative path", "home"],
		["a control character", "/\thome"],
		["nothing", undefined],
		["an empty value", ""],
	])("refuses %s and goes home", (_, value) => {
		expect(safeNext(value)).toBe("/home");
	});

	it("takes the first value when the parameter is repeated", () => {
		expect(safeNext(["/home?a=1", "//evil"])).toBe("/home?a=1");
	});
});

describe("signInPath", () => {
	it("comes back to the page that was asked for", () => {
		expect(signInPath("/home/curso?x=1")).toBe("/sign-in?next=%2Fhome%2Fcurso%3Fx%3D1");
	});

	it("does not carry next when it is the home", () => {
		expect(signInPath("/home")).toBe("/sign-in");
	});
});
