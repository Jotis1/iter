// How far a person has got (specs/study-progress, «Apartado leído» and «Avance visible»). Nothing is stored about
// sections: a section is read when every one of its visible activities has at least one answer of the account, so a
// new test makes it pending again and a retired one stops counting (design.md of lesson-reader, decision 6).
import { activityType } from "me.jotis.iter.content";
import { visibleActivities } from "@/features/reader/content";
import type { PrismaClient } from "@/lib/generated/prisma/client";

/** Progress of a unit: the read sections and how many count (those with at least one visible activity). */
export type UnitProgress = { read: Set<string>; total: number };

/** The ids, among `activityIds`, that the user has answered at least once. */
async function answered(prisma: PrismaClient, userId: string, activityIds: string[]): Promise<Set<string>> {
	if (activityIds.length === 0) return new Set();
	const rows = await prisma.activityAnswer.findMany({
		where: { userId, activityId: { in: activityIds } },
		select: { activityId: true },
		distinct: ["activityId"],
	});
	return new Set(rows.map((r) => r.activityId));
}

/** The progress of the user in each unit, by unit id. */
export async function unitsProgress(
	prisma: PrismaClient,
	userId: string,
	unitIds: readonly string[],
): Promise<Map<string, UnitProgress>> {
	const byUnit = await visibleActivities(prisma, unitIds);
	const all = [...byUnit.values()].flatMap((sections) => [...sections.values()].flat());
	const done = await answered(prisma, userId, all);
	const result = new Map<string, UnitProgress>();
	for (const [unitId, sections] of byUnit) {
		const progress: UnitProgress = { read: new Set(), total: 0 };
		for (const [sectionId, activities] of sections) {
			if (activities.length === 0) continue;
			progress.total++;
			if (activities.every((id) => done.has(id))) progress.read.add(sectionId);
		}
		result.set(unitId, progress);
	}
	return result;
}

/** The progress of the user in one unit. */
export async function unitProgress(
	prisma: PrismaClient,
	userId: string,
	unitId: string,
): Promise<UnitProgress> {
	return (await unitsProgress(prisma, userId, [unitId])).get(unitId) ?? { read: new Set(), total: 0 };
}

/** Read and counted sections added over several units: the progress of a course. */
export function sumProgress(units: Iterable<UnitProgress>): { read: number; total: number } {
	let read = 0;
	let total = 0;
	for (const unit of units) {
		read += unit.read.size;
		total += unit.total;
	}
	return { read, total };
}

/**
 * The correction of the last answer of the user to each activity, by activity id: what the reader shows for a test
 * already answered. An answer that the activity no longer accepts (its options changed) counts as not answered.
 */
export async function lastResults(
	prisma: PrismaClient,
	userId: string,
	activities: readonly { id: string; type: string; data: unknown }[],
): Promise<Map<string, { correct: boolean; feedback: unknown }>> {
	const result = new Map<string, { correct: boolean; feedback: unknown }>();
	if (activities.length === 0) return result;
	const rows = await prisma.activityAnswer.findMany({
		where: { userId, activityId: { in: activities.map((a) => a.id) } },
		orderBy: { answeredAt: "desc" },
		distinct: ["activityId"],
		select: { activityId: true, answer: true },
	});
	for (const row of rows) {
		const activity = activities.find((a) => a.id === row.activityId);
		const type = activity && activityType(activity.type);
		if (!activity || !type) continue;
		const checked = type.checkAnswer(activity.data, row.answer);
		if (checked.ok) result.set(activity.id, type.grade(activity.data, checked.answer));
	}
	return result;
}
