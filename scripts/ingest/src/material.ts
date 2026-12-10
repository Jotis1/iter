// The material of a unit (ingest-api, decision 1): its PDF converted once to text with pdftotext, without a model,
// and kept next to the PDF, outside the repo, with a mark before each page. From then on it is the only source of
// truth: the structure, the generation, the verification and the check of every quote read it, never the PDF.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { IngestError } from "./config";

/** Something that gives the text of each page of a PDF; the tests pass a fake one. */
export type Extractor = { name: string; pages: (pdf: string) => string[] };

/** pdftotext, from Poppler or Xpdf: the text of every page, with a form feed between pages. */
export const pdftotext: Extractor = {
	get name() {
		const r = spawnSync("pdftotext", ["-v"], { encoding: "utf8" });
		return /pdftotext version (\S+)/.exec(`${r.stderr}${r.stdout}`)?.[0] ?? "pdftotext";
	},
	pages(pdf) {
		const r = spawnSync("pdftotext", ["-enc", "UTF-8", pdf, "-"], {
			encoding: "utf8",
			maxBuffer: 64 * 1024 * 1024,
		});
		if (r.error || r.status !== 0)
			throw new IngestError(
				`No se pudo convertir el PDF con pdftotext (${r.error?.message ?? r.stderr.trim()}). Instala Poppler o Xpdf: en Windows, con MSYS2 (pacman -S mingw-w64-ucrt-x86_64-poppler); en macOS, \`brew install poppler\`; en Linux, el paquete poppler-utils.`,
			);
		const pages = r.stdout.split("\f");
		// pdftotext ends the last page with a form feed too
		if (pages.at(-1)?.trim() === "") pages.pop();
		return pages;
	},
};

/** Where the material of a PDF lives: next to it, with the same name and `.md`. */
export const markdownPath = (pdf: string) => join(dirname(pdf), `${basename(pdf).replace(/\.pdf$/i, "")}.md`);

const header = (pdf: string, sha256: string, converter: string) =>
	`<!-- iter: material de «${pdf}», sha256 ${sha256}, convertido con ${converter} -->`;

/** A line that starts a numbered section, such as «1.1.- Socialización y Ciclo Vital.»: it becomes a heading. */
// The dash is required: without it, any numbered list of the text would become a heading
const SECTION_LINE = /^(\d+(?:\.\d+)*)\.?-\s+\S/;

/** The text of one page as Markdown: the lines of numbered sections become headings; the rest stays as it is. */
export function pageMarkdown(text: string): string {
	return text
		.split("\n")
		.map((line) => (SECTION_LINE.test(line.trim()) ? `# ${line.trim()}` : line.trimEnd()))
		.join("\n")
		.trim();
}

/** The text of the material file: its header, then each page after its mark. */
export function materialFile(
	pdf: string,
	sha256: string,
	converter: string,
	pages: readonly string[],
): string {
	const body = pages.map((text, i) => `<!-- página ${i + 1} -->\n\n${pageMarkdown(text)}`).join("\n\n");
	return `${header(pdf, sha256, converter)}\n\n${body}\n`;
}

/** The SHA-256 of the PDF and the converter of a material file, or `null` when the file has no header. */
export function materialHeader(text: string): { sha256: string; converter: string } | null {
	const m = /^<!-- iter: material de .*?, sha256 ([0-9a-f]{64}), convertido con (.+?) -->/.exec(text);
	return m ? { sha256: m[1] as string, converter: m[2] as string } : null;
}

/** The material without its header: what every call gets. */
export const materialBody = (text: string) => text.replace(/^<!-- iter: [^\n]*\n\n/, "");

/** The text of each page of the material, from its marks: the first page is index 0. */
export function materialPages(body: string): string[] {
	const parts = body.split(/<!-- página (\d+) -->/);
	const pages: string[] = [];
	for (let i = 1; i < parts.length; i += 2) pages[Number(parts[i]) - 1] = (parts[i + 1] ?? "").trim();
	return Array.from(pages, (p) => p ?? "");
}

/**
 * The material of the unit and its pages. Reuses the file next to the PDF when pdftotext made it from the same PDF;
 * otherwise converts the PDF and writes the file. No model takes part.
 */
export function unitMaterial(o: {
	pdf: string;
	bytes: Uint8Array;
	extractor: Extractor;
	log?: (message: string) => void;
}): { markdown: string; pages: string[]; converted: boolean } {
	const sha256 = createHash("sha256").update(o.bytes).digest("hex");
	const path = markdownPath(o.pdf);
	if (existsSync(path)) {
		const text = readFileSync(path, "utf8");
		const h = materialHeader(text);
		if (h?.sha256 === sha256 && h.converter.startsWith("pdftotext")) {
			const markdown = materialBody(text);
			return { markdown, pages: materialPages(markdown), converted: false };
		}
		o.log?.(
			h?.sha256 === sha256
				? "El material se convirtió de otra forma: se convierte otra vez con pdftotext."
				: "El PDF ha cambiado desde su conversión: se convierte otra vez.",
		);
	}
	const pages = o.extractor.pages(o.pdf);
	if (pages.every((p) => p.trim() === ""))
		throw new IngestError(
			"El PDF no tiene texto que extraer: si es escaneado, necesita OCR antes de la ingesta.",
		);
	o.log?.(`Material: ${pages.length} páginas convertidas con ${o.extractor.name}.`);
	// Written to a temporary file first, so that a cut leaves no half file
	const tmp = `${path}.tmp`;
	writeFileSync(tmp, materialFile(basename(o.pdf), sha256, o.extractor.name, pages));
	renameSync(tmp, path);
	const markdown = materialBody(readFileSync(path, "utf8"));
	return { markdown, pages: materialPages(markdown), converted: true };
}
