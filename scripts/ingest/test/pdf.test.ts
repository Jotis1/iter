import { describe, expect, it } from "vitest";
import { checkQuote, pageTexts } from "../src/pdf";
import { makePdf } from "./make-pdf";

const pdf = makePdf([
	[
		"1. La socialización",
		"Podemos decir que la socialización es la",
		"adaptación de una persona en un grupo.",
	],
	[
		"2. Los roles",
		"Un rol es el conjunto de conductas que se esperan",
		"de quien ocupa una posición social.",
	],
]);

describe("pageTexts", () => {
	it("gives the text of each page, in order", async () => {
		const pages = await pageTexts(pdf);
		expect(pages).toHaveLength(2);
		expect(pages[0]).toContain("socialización");
		expect(pages[1]).toContain("posición social");
	});
});

describe("checkQuote", () => {
	it("gives the hash of a quote that is on its page, even split across lines", async () => {
		const pages = await pageTexts(pdf);
		expect(
			checkQuote(pages, {
				quote: "la socialización es la adaptación de una persona en un grupo",
				page: 1,
			}),
		).toMatch(/^[0-9a-f]{64}$/);
	});

	it("rejects an invented quote", async () => {
		const pages = await pageTexts(pdf);
		expect(
			checkQuote(pages, { quote: "la socialización es un trastorno de la conducta", page: 1 }),
		).toBeNull();
	});

	it("rejects a real quote on the wrong page, or on a page that does not exist", async () => {
		const pages = await pageTexts(pdf);
		const quote = "Un rol es el conjunto de conductas que se esperan";
		expect(checkQuote(pages, { quote, page: 1 })).toBeNull();
		expect(checkQuote(pages, { quote, page: 9 })).toBeNull();
	});

	it("rejects a quote too short to mean anything", async () => {
		expect(checkQuote(await pageTexts(pdf), { quote: "rol", page: 2 })).toBeNull();
	});
});
