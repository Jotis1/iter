import { normalizeQuote, quoteAppearsIn, quoteSha256 } from "me.jotis.iter.content";
import { extractText, getDocumentProxy } from "unpdf";

/** Text of each page of a PDF, in memory: the first page is index 0. It is never written to disk. */
export async function pageTexts(pdf: Uint8Array): Promise<string[]> {
	const doc = await getDocumentProxy(new Uint8Array(pdf));
	const { text } = await extractText(doc, { mergePages: false });
	return text;
}

/** A quote the model gave: its text and the page (counting from 1) where it says it is. */
export type Quote = { quote: string; page: number };

/**
 * Checks a quote against the text of its page. Gives the SHA-256 of the normalised quote when it is there, or `null`
 * when it is not, the page does not exist or the quote is too short to tell anything.
 */
export function checkQuote(pages: readonly string[], { quote, page }: Quote): string | null {
	const text = pages[page - 1];
	if (text === undefined || normalizeQuote(quote).length < 12) return null;
	return quoteAppearsIn(quote, text) ? quoteSha256(quote) : null;
}

/** The words of a text, normalised like the quotes, without Markdown link targets, comments or HTML tags. */
export function wordsOf(text: string): string[] {
	const plain = text
		.replace(/<!--[\s\S]*?-->/g, " ")
		.replace(/<\/?[a-z][^>]*>/gi, " ")
		.replace(/\]\([^)]*\)/g, " ");
	return normalizeQuote(plain)
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);
}

/** The share of the page's words the Markdown must keep: the rest is headers and footers it may drop. */
export const MIN_COVERAGE = 0.95;

/**
 * Checks the Markdown of one page against the text of that page in the PDF (ingest-api, decision 1): no word that is
 * not on the page, and at least `MIN_COVERAGE` of the page's words. Order is not checked, because columns and tables
 * come out of the PDF in a different order.
 */
export function checkPage(pageText: string, markdown: string): { invented: string[]; coverage: number } {
	const page = wordsOf(pageText);
	const md = new Set(wordsOf(markdown));
	const onPage = new Set(page);
	const invented = [...md].filter((w) => !onPage.has(w));
	const coverage = page.length === 0 ? 1 : page.filter((w) => md.has(w)).length / page.length;
	return { invented, coverage };
}
