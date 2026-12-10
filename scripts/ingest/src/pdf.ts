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
