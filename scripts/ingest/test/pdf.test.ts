import { describe, expect, it } from "vitest";
import { checkPage, checkQuote, pageTexts } from "../src/pdf";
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

describe("checkPage", () => {
	const page =
		"Tema 1. La socialización es el proceso por el que una persona aprende las normas del grupo.";

	it("accepts a page in Markdown with the same words", () => {
		const md =
			"# Tema 1\n\n**La socialización** es el proceso por el que una persona aprende las normas del grupo.";
		expect(checkPage(page, md)).toEqual({ invented: [], coverage: 1 });
	});

	it("ignores HTML tags, such as a line break inside a table", () => {
		expect(checkPage("Uno dos", "| Uno<br>dos |").invented).toEqual([]);
	});

	it("names the words that are not on the page", () => {
		expect(checkPage(page, `${page} Y algo más.`).invented).toEqual(["y", "algo", "más"]);
	});

	it("measures what the Markdown left out", () => {
		expect(checkPage(page, "La socialización es el proceso.").coverage).toBeLessThan(0.95);
	});

	it("accepts a page without the header that repeats on every page", () => {
		const body = Array.from(
			{ length: 12 },
			(_, i) => `Frase número ${i} del contenido de la unidad sobre la dinámica social.`,
		).join(" ");
		expect(checkPage(`Contexto de la Intervención Social ${body}`, body).coverage).toBeGreaterThanOrEqual(
			0.95,
		);
	});
});
