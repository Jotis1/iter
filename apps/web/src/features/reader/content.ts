// What the reader may show: only what is published and not retired, with every parent visible too
// (specs/lesson-reader, «Contenido retirado o en borrador»). The client comes as an argument so the database tests can
// pass their own; the pages pass `db()`.
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { neighbours, readingOrder, type SectionNode, sectionTree } from "./tree";

const visible = { retiredAt: null };

/** A visible course with its visible modules and units, each in its order. */
export type CourseOutline = {
	id: string;
	title: string;
	modules: {
		id: string;
		code: string;
		title: string;
		units: { id: string; number: number; title: string }[];
	}[];
};

const outlineSelect = {
	id: true,
	title: true,
	modules: {
		where: visible,
		orderBy: { order: "asc" },
		select: {
			id: true,
			code: true,
			title: true,
			units: {
				where: visible,
				orderBy: { number: "asc" },
				select: { id: true, number: true, title: true },
			},
		},
	},
} as const;

/** Every visible course, by title. */
export function listCourses(prisma: PrismaClient): Promise<CourseOutline[]> {
	return prisma.course.findMany({ where: visible, orderBy: { title: "asc" }, select: outlineSelect });
}

/** The visible course with that id, or `null`. */
export function findCourse(prisma: PrismaClient, courseId: string): Promise<CourseOutline | null> {
	return prisma.course.findFirst({ where: { id: courseId, ...visible }, select: outlineSelect });
}

/** A visible unit with its tree of visible sections and the reading order. */
export type UnitView = {
	course: { id: string; title: string };
	module: { id: string; code: string; title: string };
	unit: { id: string; number: number; title: string };
	tree: SectionNode[];
	order: SectionNode[];
};

/** The unit `unitId` of course `courseId` when the whole chain is visible, or `null`. */
export async function findUnit(
	prisma: PrismaClient,
	courseId: string,
	unitId: string,
): Promise<UnitView | null> {
	const unit = await prisma.unit.findFirst({
		where: { id: unitId, ...visible, module: { ...visible, courseId, course: visible } },
		select: {
			id: true,
			number: true,
			title: true,
			module: {
				select: { id: true, code: true, title: true, course: { select: { id: true, title: true } } },
			},
			sections: {
				select: { id: true, parentId: true, number: true, title: true, order: true, retiredAt: true },
			},
		},
	});
	if (!unit) return null;
	const tree = sectionTree(
		unit.sections.map(({ retiredAt, ...s }) => ({ ...s, retired: retiredAt !== null })),
	);
	const { course, ...module } = unit.module;
	return {
		course,
		module,
		unit: { id: unit.id, number: unit.number, title: unit.title },
		tree,
		order: readingOrder(tree),
	};
}

/** A visible activity of a section, with its data as published: the page decides what reaches the browser. */
export type SectionActivity = { id: string; type: string; data: unknown };

/** A visible section with its text, its activities in order and its neighbours in reading order. */
export type SectionView = Omit<UnitView, "tree"> & {
	section: { id: string; number: string; title: string; body: string };
	activities: SectionActivity[];
	previous: SectionNode | null;
	next: SectionNode | null;
};

/** The section numbered `number` of a visible unit, when it and all its parents are visible, or `null`. */
export async function findSection(
	prisma: PrismaClient,
	courseId: string,
	unitId: string,
	number: string,
): Promise<SectionView | null> {
	const unit = await findUnit(prisma, courseId, unitId);
	const node = unit?.order.find((s) => s.number === number);
	if (!unit || !node) return null;
	const section = await prisma.section.findUnique({
		where: { id: node.id },
		select: {
			id: true,
			number: true,
			title: true,
			body: true,
			concepts: {
				where: visible,
				orderBy: { order: "asc" },
				select: {
					activities: {
						where: visible,
						orderBy: { order: "asc" },
						select: { id: true, type: true, data: true },
					},
				},
			},
		},
	});
	if (!section) return null;
	const { concepts, ...rest } = section;
	return {
		course: unit.course,
		module: unit.module,
		unit: unit.unit,
		order: unit.order,
		section: rest,
		activities: concepts.flatMap((c) => c.activities),
		...neighbours(unit.order, node.id),
	};
}

/** A visible concept of a unit, with its section and its visible activities in order. */
export type VisibleConcept = { id: string; sectionId: string; activities: string[] };

/** The visible sections of a unit in reading order, and its visible concepts in that order. */
type UnitContent = { sections: string[]; concepts: VisibleConcept[] };

/**
 * What is visible inside each unit, by unit id: the sections in preorder, and the concepts and activities by their order.
 * A concept under a retired section or parent section is left out, and so is a retired concept or activity.
 */
async function unitsContent(
	prisma: PrismaClient,
	unitIds: readonly string[],
): Promise<Map<string, UnitContent>> {
	const sections = await prisma.section.findMany({
		where: { unitId: { in: [...unitIds] } },
		select: {
			id: true,
			unitId: true,
			parentId: true,
			number: true,
			title: true,
			order: true,
			retiredAt: true,
			concepts: {
				where: visible,
				orderBy: { order: "asc" },
				select: {
					id: true,
					activities: { where: visible, orderBy: { order: "asc" }, select: { id: true } },
				},
			},
		},
	});
	const result = new Map<string, UnitContent>();
	for (const unitId of unitIds) {
		const rows = sections.filter((s) => s.unitId === unitId);
		const byId = new Map(rows.map((s) => [s.id, s]));
		const order = readingOrder(sectionTree(rows.map((s) => ({ ...s, retired: s.retiredAt !== null }))));
		result.set(unitId, {
			sections: order.map((node) => node.id),
			concepts: order.flatMap((node) =>
				(byId.get(node.id)?.concepts ?? []).map((c) => ({
					id: c.id,
					sectionId: node.id,
					activities: c.activities.map((a) => a.id),
				})),
			),
		});
	}
	return result;
}

/** The visible concepts of each unit, by unit id, in reading order. */
export async function visibleConcepts(
	prisma: PrismaClient,
	unitIds: readonly string[],
): Promise<Map<string, VisibleConcept[]>> {
	const content = await unitsContent(prisma, unitIds);
	return new Map([...content].map(([unitId, unit]) => [unitId, unit.concepts]));
}

/**
 * The visible activities of each visible section of the units, by unit and section. The progress counts with them, so
 * an activity under a retired concept, section or parent section does not count. A visible section without visible
 * concepts is there with no activities.
 */
export async function visibleActivities(
	prisma: PrismaClient,
	unitIds: readonly string[],
): Promise<Map<string, Map<string, string[]>>> {
	const content = await unitsContent(prisma, unitIds);
	const result = new Map<string, Map<string, string[]>>();
	for (const [unitId, unit] of content) {
		const bySection = new Map<string, string[]>(unit.sections.map((id) => [id, []]));
		for (const concept of unit.concepts) bySection.get(concept.sectionId)?.push(...concept.activities);
		result.set(unitId, bySection);
	}
	return result;
}

/** The visible activities with those ids, with their data as published, in the order of `ids`. */
export async function findActivities(
	prisma: PrismaClient,
	ids: readonly string[],
): Promise<SectionActivity[]> {
	if (ids.length === 0) return [];
	const rows = await prisma.activity.findMany({
		where: { id: { in: [...ids] }, ...visible },
		select: { id: true, type: true, data: true },
	});
	const byId = new Map(rows.map((r) => [r.id, r]));
	return ids.flatMap((id) => byId.get(id) ?? []);
}
