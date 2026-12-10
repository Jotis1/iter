import { describe, expect, it } from "vitest";
import { normalizeQuote, quoteAppearsIn, quoteSha256 } from "../src";

const clean = "La socialización es la adaptación de una persona en un grupo";

describe("quote normalisation", () => {
	it("gives the same hash to a quote split across lines", () => {
		expect(quoteSha256("La socialización es la\nadaptación de una   persona\r\nen un grupo")).toBe(
			quoteSha256(clean),
		);
	});

	it("joins a word broken by a line-break hyphen or a soft hyphen", () => {
		expect(quoteSha256("La socializa-\nción es la adaptación de una persona en un grupo")).toBe(
			quoteSha256(clean),
		);
		expect(quoteSha256("La sociali­zación es la adaptación de una persona en un grupo")).toBe(
			quoteSha256(clean),
		);
	});

	it("treats typographic quotes as plain ones", () => {
		expect(normalizeQuote("el “otro significativo” y «la norma»")).toBe(
			normalizeQuote('el "otro significativo" y "la norma"'),
		);
	});

	it("ignores case and composed or decomposed accents", () => {
		expect(quoteSha256(clean.toUpperCase())).toBe(quoteSha256(clean));
		expect(quoteSha256(clean.normalize("NFD"))).toBe(quoteSha256(clean));
	});

	it("is a SHA-256 in hexadecimal", () => {
		expect(quoteSha256(clean)).toMatch(/^[0-9a-f]{64}$/);
	});

	it("finds a quote in a page laid out in lines", () => {
		const page =
			"1.1.- Socialización\nPodemos decir que la socialización es la\nadaptación de una persona en un grupo, asumiendo...";
		expect(quoteAppearsIn("la socialización es la adaptación de una persona en un grupo", page)).toBe(
			true,
		);
		expect(quoteAppearsIn("la socialización es un trastorno", page)).toBe(false);
		expect(quoteAppearsIn("   ", page)).toBe(false);
	});
});
