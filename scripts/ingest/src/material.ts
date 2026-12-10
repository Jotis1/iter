// The material of a unit as Markdown (ingest-api, decision 1): converted once from its PDF, checked page by page
// against the text extracted in local, and kept next to the PDF, outside the repo.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { IngestError } from "./config";
import { checkPage, MIN_COVERAGE } from "./pdf";
import type { ConversionAnswer } from "./prompts";

/** Pages per conversion call: few enough for one answer and for the Read tool, which reads PDFs in parts. */
export const PAGES_PER_CALL = 8;

/** Where the Markdown of a PDF lives: next to it, with the same name and `.md`. */
export const markdownPath = (pdf: string) => join(dirname(pdf), `${basename(pdf).replace(/\.pdf$/i, "")}.md`);

const header = (pdf: string, sha256: string, model: string) =>
	`<!-- iter: material de «${pdf}», sha256 ${sha256}, convertido con ${model} -->`;

/** The text of the material file: its header, then each page after its mark. */
export function materialFile(pdf: string, sha256: string, model: string, pages: readonly string[]): string {
	const body = pages.map((md, i) => `<!-- página ${i + 1} -->\n\n${md.trim()}`).join("\n\n");
	return `${header(pdf, sha256, model)}\n\n${body}\n`;
}

/** The SHA-256 of the PDF a material file was converted from, or `null` when the file has no header. */
export function materialSha256(text: string): string | null {
	return /^<!-- iter: material de .*?, sha256 ([0-9a-f]{64}),/.exec(text)?.[1] ?? null;
}

/** The material without its header: what every call gets. */
export const materialBody = (text: string) => text.replace(/^<!-- iter: [^\n]*\n\n/, "");

/** Something that converts a range of pages: the model, through the pipeline's `ask`. */
export type Converter = (first: number, last: number) => Promise<ConversionAnswer>;

/**
 * The Markdown of the unit's material, without its header. Reuses the file next to the PDF when it was converted from
 * the same PDF; otherwise converts the PDF in ranges of pages, checks every page and only then writes the file. A
 * page that does not pass stops the run before anything is generated.
 */
export async function unitMaterial(o: {
	pdf: string;
	bytes: Uint8Array;
	pages: readonly string[];
	model: string;
	convert: Converter;
	log?: (message: string) => void;
}): Promise<{ markdown: string; converted: boolean }> {
	const sha256 = createHash("sha256").update(o.bytes).digest("hex");
	const path = markdownPath(o.pdf);
	if (existsSync(path)) {
		const text = readFileSync(path, "utf8");
		if (materialSha256(text) === sha256) return { markdown: materialBody(text), converted: false };
		o.log?.("El PDF ha cambiado desde su conversión: se convierte otra vez.");
	}

	const markdown: string[] = new Array(o.pages.length).fill("");
	const ranges: [number, number][] = [];
	for (let first = 1; first <= o.pages.length; first += PAGES_PER_CALL)
		ranges.push([first, Math.min(first + PAGES_PER_CALL - 1, o.pages.length)]);
	// All the ranges at once: with the API they go in the same batch
	o.log?.(`Material: ${o.pages.length} páginas en ${ranges.length} partes...`);
	const answers = await Promise.all(ranges.map(([first, last]) => o.convert(first, last)));
	answers.forEach((answer, i) => {
		const [first, last] = ranges[i] as [number, number];
		for (const p of answer.pages)
			if (p.page >= first && p.page <= last) markdown[p.page - 1] = p.markdown;
	});

	const failing: string[] = [];
	o.pages.forEach((text, i) => {
		const { invented, coverage } = checkPage(text, markdown[i] ?? "");
		if (invented.length > 0)
			failing.push(
				`página ${i + 1}: palabras que no están en el PDF (${invented.slice(0, 5).join(", ")})`,
			);
		else if (coverage < MIN_COVERAGE)
			failing.push(
				`página ${i + 1}: solo tiene el ${Math.floor(coverage * 100)} % de las palabras del PDF`,
			);
	});
	if (failing.length > 0)
		throw new IngestError(
			`La conversión del PDF a Markdown no coincide con el PDF; no se genera nada.\n${failing.map((f) => `- ${f}`).join("\n")}`,
		);

	// Written to a temporary file first, so that a cut leaves no half file
	const tmp = `${path}.tmp`;
	writeFileSync(tmp, materialFile(basename(o.pdf), sha256, o.model, markdown));
	renameSync(tmp, path);
	return { markdown: materialBody(readFileSync(path, "utf8")), converted: true };
}
