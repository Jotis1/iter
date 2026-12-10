// Loading of the course content into the database, at the end of each deployment (content-model-and-ingest,
// decision 4). It validates the whole folder, keeps what is published (`reviewed` in the files), writes only what
// changed and marks as retired what is no longer there. Everything happens in one transaction: invalid content, or a
// failure halfway, leaves the database as it was.
import { createHash } from "node:crypto";
import { type ContentSet, loadContent, publishedContent } from "me.jotis.iter.content";
import type { Prisma, PrismaClient } from "./generated/prisma/client";

type Tx = Prisma.TransactionClient;
type Row = { id: string; contentHash: string } & Record<string, unknown>;

/** Tables in the order a parent comes before its children. */
const TABLES = ["course", "module", "unit", "section", "concept", "activity"] as const;
type Table = (typeof TABLES)[number];

/** What a load did in one table. */
export type TableCounts = { created: number; updated: number; retired: number; unchanged: number };
/** What a load did, per table. */
export type SyncReport = Record<Table, TableCounts>;

/** Content that does not validate: the load stops before writing anything. */
export class InvalidContentError extends Error {}

function hashOf(fields: Record<string, unknown>): string {
	return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

function withHash(fields: { id: string } & Record<string, unknown>): Row {
	return { ...fields, contentHash: hashOf(fields) };
}

const source = (s: { source: { file: string; page: number; quote_sha256: string } }) => ({
	sourceFile: s.source.file,
	sourcePage: s.source.page,
	sourceQuoteSha256: s.source.quote_sha256,
});

/** Section numbers in reading order: 1, 1.1, 1.2, 2, 2.1... */
function compareNumbers(a: string, b: string): number {
	const pa = a.split(".").map(Number);
	const pb = b.split(".").map(Number);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const d = (pa[i] ?? -1) - (pb[i] ?? -1);
		if (d !== 0) return d;
	}
	return 0;
}

/** The rows each table should hold, from the published content, parents first. */
export function rowsOf(content: ContentSet): Record<Table, Row[]> {
	const sections = [...content.sections].sort((a, b) =>
		a.unitId === b.unitId ? compareNumbers(a.number, b.number) : a.unitId.localeCompare(b.unitId),
	);
	return {
		course: content.courses.map((c) => withHash({ id: c.id, title: c.title })),
		module: content.modules.map((m) =>
			withHash({ id: m.id, courseId: m.courseId, code: m.code, title: m.title, order: m.order }),
		),
		unit: content.units.map((u) =>
			withHash({
				id: u.id,
				moduleId: u.moduleId,
				number: u.number,
				title: u.title,
				materialFile: u.material.file,
				materialSha256: u.material.sha256,
			}),
		),
		section: sections.map((s, i) =>
			withHash({
				id: s.id,
				unitId: s.unitId,
				parentId: s.parentId,
				number: s.number,
				order: i + 1,
				title: s.title,
				body: s.body,
				...source(s),
			}),
		),
		concept: content.concepts.map((c) =>
			withHash({
				id: c.id,
				unitId: c.unitId,
				sectionId: c.sectionId,
				order: c.order,
				name: c.name,
				definition: c.definition,
				...source(c),
			}),
		),
		activity: content.activities.map((a) =>
			withHash({
				id: a.id,
				conceptId: a.conceptId,
				order: a.order,
				type: a.type,
				data: a.data,
				...source(a),
			}),
		),
	};
}

/** The Prisma delegate of a table, with only what the load uses. */
type Delegate = {
	findMany(args: {
		select: { id: true; contentHash: true; retiredAt: true };
	}): Promise<{ id: string; contentHash: string; retiredAt: Date | null }[]>;
	create(args: { data: Row }): Promise<unknown>;
	update(args: { where: { id: string }; data: Row & { retiredAt: null } }): Promise<unknown>;
	updateMany(args: {
		where: { id: { in: string[] }; retiredAt: null };
		data: { retiredAt: Date };
	}): Promise<{ count: number }>;
};

function delegate(tx: Tx, table: Table): Delegate {
	return tx[table] as unknown as Delegate;
}

/**
 * Validates the content folder at `root` and loads what is published into the database. Throws
 * `InvalidContentError` without touching the database when the content does not validate.
 */
export async function syncContent(prisma: PrismaClient, root: string, now = new Date()): Promise<SyncReport> {
	const { content, problems } = loadContent(root);
	if (problems.length > 0) {
		const list = problems.map((p) => `- ${p.file}${p.field ? ` (${p.field})` : ""}: ${p.message}`);
		throw new InvalidContentError(`El contenido no es válido:\n${list.join("\n")}`);
	}
	const rows = rowsOf(publishedContent(content));

	return prisma.$transaction(
		async (tx) => {
			const report = {} as SyncReport;
			for (const table of TABLES) {
				const d = delegate(tx, table);
				const counts: TableCounts = { created: 0, updated: 0, retired: 0, unchanged: 0 };
				const existing = new Map(
					(await d.findMany({ select: { id: true, contentHash: true, retiredAt: true } })).map(
						(r) => [r.id, r],
					),
				);
				for (const row of rows[table]) {
					const before = existing.get(row.id);
					if (!before) {
						await d.create({ data: row });
						counts.created++;
					} else if (before.contentHash !== row.contentHash || before.retiredAt !== null) {
						await d.update({ where: { id: row.id }, data: { ...row, retiredAt: null } });
						counts.updated++;
					} else counts.unchanged++;
				}
				const kept = new Set(rows[table].map((r) => r.id));
				const gone = [...existing.values()]
					.filter((r) => !kept.has(r.id) && r.retiredAt === null)
					.map((r) => r.id);
				if (gone.length > 0)
					counts.retired = (
						await d.updateMany({
							where: { id: { in: gone }, retiredAt: null },
							data: { retiredAt: now },
						})
					).count;
				report[table] = counts;
			}
			return report;
		},
		{ timeout: 120_000, maxWait: 30_000 },
	);
}

/** One line per table, in Spanish, for the build log. */
export function describeReport(report: SyncReport): string {
	const names: Record<Table, string> = {
		course: "cursos",
		module: "módulos",
		unit: "unidades",
		section: "apartados",
		concept: "conceptos",
		activity: "actividades",
	};
	return TABLES.map((t) => {
		const c = report[t];
		const published = c.created + c.updated + c.unchanged;
		return `${names[t]}: ${published} publicados (${c.created} nuevos, ${c.updated} cambiados, ${c.unchanged} sin cambios), ${c.retired} retirados`;
	}).join("\n");
}
