import { describe, expect, it } from "vitest";
import { isAllowed, sessionVerdict } from "@/features/auth/access";

describe("isAllowed", () => {
	it("opens Iter to anyone with an empty list", () => {
		expect(isAllowed("quien@sea.es", [])).toBe(true);
	});

	it("compares addresses in lower case", () => {
		expect(isAllowed(" Ana@Ejemplo.ES ", ["ana@ejemplo.es"])).toBe(true);
		expect(isAllowed("otra@ejemplo.es", ["ana@ejemplo.es"])).toBe(false);
	});

	it("refuses an account without an address when there is a list", () => {
		expect(isAllowed(null, ["ana@ejemplo.es"])).toBe(false);
	});
});

describe("sessionVerdict", () => {
	it("sends a request without a session to sign in", () => {
		expect(sessionVerdict(undefined, [])).toBe("sign-in");
	});

	it("lets a session on the list through", () => {
		expect(sessionVerdict("ana@ejemplo.es", ["ana@ejemplo.es"])).toBe("ok");
	});

	it("stops an open session whose address was removed from the list", () => {
		expect(sessionVerdict("ana@ejemplo.es", ["jotis@ejemplo.es"])).toBe("not-allowed");
	});
});
