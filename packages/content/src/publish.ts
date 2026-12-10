import type { ContentSet } from "./load";

/**
 * What a merge to `main` publishes: `reviewed` elements whose parents are published too. A section needs its parent
 * section; a concept, its section; an activity, its concept. Courses, modules and units are published when they hold
 * at least one published section, so that an all-draft unit does not show up empty.
 */
export function publishedContent(content: ContentSet): ContentSet {
	const reviewed = new Set(content.sections.filter((s) => s.status === "reviewed").map((s) => s.id));
	const parentOf = new Map(content.sections.map((s) => [s.id, s.parentId]));
	const isPublished = (id: string): boolean => {
		if (!reviewed.has(id)) return false;
		const parent = parentOf.get(id) ?? null;
		return parent === null || isPublished(parent);
	};

	const sections = content.sections.filter((s) => isPublished(s.id));
	const sectionIds = new Set(sections.map((s) => s.id));
	const concepts = content.concepts.filter((c) => c.status === "reviewed" && sectionIds.has(c.sectionId));
	const conceptIds = new Set(concepts.map((c) => c.id));
	const activities = content.activities.filter(
		(a) => a.status === "reviewed" && conceptIds.has(a.conceptId),
	);

	const unitIds = new Set(sections.map((s) => s.unitId));
	const units = content.units.filter((u) => unitIds.has(u.id));
	const moduleIds = new Set(units.map((u) => u.moduleId));
	const modules = content.modules.filter((m) => moduleIds.has(m.id));
	const courseIds = new Set(modules.map((m) => m.courseId));
	const courses = content.courses.filter((c) => courseIds.has(c.id));

	return { courses, modules, units, sections, concepts, activities };
}
