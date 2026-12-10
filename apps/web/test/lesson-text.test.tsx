import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LessonText } from "@/features/reader/lesson-text";

const html = (markdown: string) => renderToStaticMarkup(<LessonText markdown={markdown} />);

describe("LessonText", () => {
	it("renders a ## heading as an h2, under the h1 of the page", () => {
		expect(html("Intro.\n\n## Qué es\n\nTexto.\n\n### Un detalle")).toBe(
			'<div class="prose"><p>Intro.</p>\n<h2>Qué es</h2>\n<p>Texto.</p>\n<h3>Un detalle</h3></div>',
		);
	});

	it("moves the headings so the highest is an h2, without skipping levels", () => {
		expect(html("# Uno\n\n## Dos")).toContain("<h2>Uno</h2>\n<h3>Dos</h3>");
		expect(html("### Uno\n\n#### Dos")).toContain("<h2>Uno</h2>\n<h3>Dos</h3>");
	});

	it("renders a numbered list as an ordered list, with its bold", () => {
		expect(html("1. **Teorías biológicas**: necesarias.\n2. Otra.")).toContain(
			"<ol>\n<li><strong>Teorías biológicas</strong>: necesarias.</li>\n<li>Otra.</li>\n</ol>",
		);
	});

	it("never renders HTML that comes in the text", () => {
		const out = html(
			'Hola <script>alert(1)</script> <img src="x" onerror="alert(1)">\n\n<div>bloque</div>',
		);
		expect(out).not.toMatch(/<script|<img|<div>bloque/);
	});
});
