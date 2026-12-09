import { createHash } from "node:crypto";

const SOFT_HYPHEN = /­/g;
// A word split across two lines of a PDF: "socializa-\nción" becomes "socialización".
const LINE_BREAK_HYPHEN = /(\p{L})-\s*\n\s*(\p{L})/gu;
const QUOTES = /[‘’‚‛′]/g;
const DOUBLE_QUOTES = /[“”„‟«»″]/g;
const WHITESPACE = /\s+/g;

/**
 * Normalises a quote so that the same sentence gives the same text however the PDF lays it out: NFC, no soft or
 * line-break hyphens, plain quotes, single spaces and lower case.
 */
export function normalizeQuote(text: string): string {
	return text
		.normalize("NFC")
		.replace(SOFT_HYPHEN, "")
		.replace(LINE_BREAK_HYPHEN, "$1$2")
		.replace(QUOTES, "'")
		.replace(DOUBLE_QUOTES, '"')
		.replace(WHITESPACE, " ")
		.trim()
		.toLowerCase();
}

/** SHA-256, in hexadecimal, of the normalised quote: what a source reference keeps instead of the text. */
export function quoteSha256(text: string): string {
	return createHash("sha256").update(normalizeQuote(text)).digest("hex");
}

/** Whether `quote` appears in `pageText` once both are normalised. */
export function quoteAppearsIn(quote: string, pageText: string): boolean {
	const needle = normalizeQuote(quote);
	return needle.length > 0 && normalizeQuote(pageText).includes(needle);
}
