/**
 * A minimal PDF with one page per entry of `pages`, each a list of lines, so the tests never use the course material.
 * Text in Latin-1 (WinAnsi), Helvetica.
 */
export function makePdf(pages: readonly (readonly string[])[]): Uint8Array {
	const objects: string[] = [];
	const add = (body: string) => objects.push(body);
	add("<< /Type /Catalog /Pages 2 0 R >>");
	const pagesIndex = objects.push("") - 1; // filled once the pages exist
	const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
	const kids: number[] = [];
	for (const lines of pages) {
		const escapePdf = (s: string) =>
			s.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
		const stream = `BT /F1 11 Tf 14 TL 50 780 Td ${lines.map((l) => `(${escapePdf(l)}) Tj T*`).join(" ")} ET`;
		const content = add(
			`<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
		);
		kids.push(
			add(
				`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${content} 0 R >>`,
			),
		);
	}
	objects[pagesIndex] =
		`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

	let out = "%PDF-1.4\n";
	const offsets: number[] = [];
	objects.forEach((body, i) => {
		offsets.push(Buffer.byteLength(out, "latin1"));
		out += `${i + 1} 0 obj\n${body}\nendobj\n`;
	});
	const xref = Buffer.byteLength(out, "latin1");
	out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
	for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
	out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	return new Uint8Array(Buffer.from(out, "latin1"));
}
