// The text of a lesson, from its Markdown, on the server: no JavaScript reaches the browser and no HTML of the text is
// ever rendered (specs/lesson-reader, «Texto de la lección»; design.md of lesson-reader, decision 3).
import Markdown from "react-markdown";

/** The part of an mdast node this file reads: headings have a `depth`, parents have `children`. */
type MdNode = { type: string; depth?: number; children?: MdNode[] };

function headings(node: MdNode): MdNode[] {
	const own = node.type === "heading" ? [node] : [];
	return [...own, ...(node.children ?? []).flatMap(headings)];
}

/**
 * Moves the headings of the text so the highest one is an `h2`, under the `h1` of the section, keeping the distance
 * between levels. A text that starts at `#` or at `###` gives the same outline.
 */
export function shiftHeadings() {
	return (tree: MdNode) => {
		const all = headings(tree);
		const top = Math.min(...all.map((h) => h.depth ?? 6));
		for (const heading of all) heading.depth = Math.min(6, (heading.depth ?? 6) - top + 2);
	};
}

/** The text of a lesson with Regula's styles for long text. */
export function LessonText({ markdown }: { markdown: string }) {
	return (
		<div className="prose">
			<Markdown skipHtml remarkPlugins={[shiftHeadings]}>
				{markdown}
			</Markdown>
		</div>
	);
}
