import { describe, expect, it } from "vitest";
import { checkQuote } from "../src/pdf";

const pages = [
	"Unidad 1. La dinamica social",
	"# 1.1.- Los roles\nUn rol es el conjunto de conductas que se esperan de quien\nocupa una posicion social determinada.",
];

describe("checkQuote", () => {
	it("finds a quote on its page of the material, across line breaks", () => {
		const quote = "Un rol es el conjunto de conductas que se esperan de quien ocupa una posicion social";
		expect(checkQuote(pages, { quote, page: 2 })).toMatch(/^[0-9a-f]{64}$/);
	});

	it("does not count the # of a heading, which is not in the PDF", () => {
		expect(checkQuote(pages, { quote: "1.1.- Los roles Un rol es el conjunto", page: 2 })).not.toBeNull();
	});

	it("refuses a quote on another page, a page that does not exist and a quote too short", () => {
		const quote = "Un rol es el conjunto de conductas";
		expect(checkQuote(pages, { quote, page: 1 })).toBeNull();
		expect(checkQuote(pages, { quote, page: 9 })).toBeNull();
		expect(checkQuote(pages, { quote: "rol", page: 2 })).toBeNull();
	});
});
