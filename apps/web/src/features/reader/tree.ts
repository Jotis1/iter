// The sections of a unit as the reader walks them: a tree in the order of the material, without what is retired
// (specs/lesson-reader, «Orden de lectura» and «Contenido retirado o en borrador»). Pure, so it is tested without a
// database: a unit has a few dozen sections, and the reader loads them all at once.

/** What the tree needs of a section. */
export type SectionRow = {
	id: string;
	parentId: string | null;
	number: string;
	title: string;
	order: number;
	retired: boolean;
};

/** A visible section with its visible children, in their order. */
export type SectionNode = Omit<SectionRow, "retired" | "parentId"> & { children: SectionNode[] };

/**
 * The visible sections as a tree: siblings by `order`, and nothing under a retired section, or under a parent that
 * is not among the rows.
 */
export function sectionTree(rows: readonly SectionRow[]): SectionNode[] {
	const byParent = new Map<string | null, SectionRow[]>();
	for (const row of rows) {
		const siblings = byParent.get(row.parentId) ?? [];
		siblings.push(row);
		byParent.set(row.parentId, siblings);
	}
	const build = (parentId: string | null): SectionNode[] =>
		(byParent.get(parentId) ?? [])
			.filter((row) => !row.retired)
			.sort((a, b) => a.order - b.order)
			.map(({ id, number, title, order }) => ({ id, number, title, order, children: build(id) }));
	return build(null);
}

/** The visible sections in reading order: every parent before its children (preorder). */
export function readingOrder(tree: readonly SectionNode[]): SectionNode[] {
	return tree.flatMap((node) => [node, ...readingOrder(node.children)]);
}

/** The sections before and after `id` in reading order, or `null` at either end. */
export function neighbours(
	order: readonly SectionNode[],
	id: string,
): { previous: SectionNode | null; next: SectionNode | null } {
	const i = order.findIndex((node) => node.id === id);
	if (i === -1) return { previous: null, next: null };
	return { previous: order[i - 1] ?? null, next: order[i + 1] ?? null };
}
