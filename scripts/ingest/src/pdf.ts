// The check of each quote against the material, which is the only source of truth (ingest-api, decision 1).
import { normalizeQuote, quoteAppearsIn, quoteSha256 } from "me.jotis.iter.content";

/** A quote the model gave: its text and the page (counting from 1) where it says it is. */
export type Quote = { quote: string; page: number };

/**
 * Checks a quote against the text of its page of the material. Gives the SHA-256 of the normalised quote when it is
 * there, or `null` when it is not, the page does not exist or the quote is too short to tell anything. The # that
 * makes a line a heading does not count: it is not in the PDF.
 */
export function checkQuote(pages: readonly string[], { quote, page }: Quote): string | null {
	const text = pages[page - 1]?.replace(/^# /gm, "");
	if (text === undefined || normalizeQuote(quote).length < 12) return null;
	return quoteAppearsIn(quote, text) ? quoteSha256(quote) : null;
}
