import { describe, expect, it } from "vitest";
import { t } from "@/lib/messages";

describe("t", () => {
	it("returns the text of a key", () => {
		expect(t("app.skipLink")).toBe("Ir al contenido");
	});

	it("fills the values of a whole message", () => {
		expect(t("home.title", { name: "Ana" })).toBe("Hola, Ana");
		expect(t("privacy.deleteBody", { email: "rgpd@jotis.me" })).toContain("Escribe a rgpd@jotis.me");
	});

	it("formats numbers for Spain", () => {
		expect(t("home.title", { name: 1284.5 })).toBe("Hola, 1.284,5");
	});

	it("leaves a placeholder without a value untouched, so the gap shows in review", () => {
		expect(t("home.title")).toBe("Hola, {name}");
	});

	it("does not compile with a key that is not in the catalogue", () => {
		// @ts-expect-error: "home.nope" is not a key of the catalogue, which is what this test checks
		expect(() => t("home.nope")).toThrow("Missing message: home.nope");
	});
});
