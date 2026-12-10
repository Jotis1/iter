// What is due today for an account (specs/spaced-repetition, «Qué toca hoy» and «Qué test se pregunta»). The schedule
// comes from every answer of the account to the concepts of the units, including answers to tests retired since: they
// are still history of that idea (design, decision 3). Only visible concepts with a visible test are due.
import { visibleConcepts } from "@/features/reader/content";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { dayOf, pickActivity, type ScheduledAnswer, schedule } from "./schedule";

/** A concept due today: its section, the activity to ask and how many days late it is (0 when due today). */
export type DueConcept = { conceptId: string; sectionId: string; activityId: string; overdue: number };

/**
 * The concepts due on the day of `now` in each unit, by unit id: most overdue first and, on a tie, in reading order.
 * Every unit asked for is in the result, with an empty list when nothing is due.
 */
export async function dueConcepts(
	prisma: PrismaClient,
	userId: string,
	unitIds: readonly string[],
	now: Date,
): Promise<Map<string, DueConcept[]>> {
	const byUnit = await visibleConcepts(prisma, unitIds);
	const concepts = [...byUnit.values()].flat().filter((c) => c.activities.length > 0);
	const rows =
		concepts.length === 0
			? []
			: await prisma.activityAnswer.findMany({
					where: { userId, activity: { conceptId: { in: concepts.map((c) => c.id) } } },
					orderBy: { answeredAt: "asc" },
					select: {
						activityId: true,
						correct: true,
						answeredAt: true,
						activity: { select: { conceptId: true } },
					},
				});
	const answers: ScheduledAnswer[] = rows.map((r) => ({
		conceptId: r.activity.conceptId,
		activityId: r.activityId,
		correct: r.correct,
		at: r.answeredAt,
	}));
	const slots = schedule(answers);
	const today = dayOf(now);

	const result = new Map<string, DueConcept[]>();
	for (const [unitId, unitConcepts] of byUnit) {
		const due: DueConcept[] = [];
		for (const concept of unitConcepts) {
			const slot = slots.get(concept.id);
			if (!slot || slot.due > today) continue;
			const activityId = pickActivity(
				concept.activities,
				answers.filter((a) => a.conceptId === concept.id),
			);
			if (activityId)
				due.push({
					conceptId: concept.id,
					sectionId: concept.sectionId,
					activityId,
					overdue: today - slot.due,
				});
		}
		// A stable sort keeps the reading order among concepts equally late
		result.set(
			unitId,
			due.sort((a, b) => b.overdue - a.overdue),
		);
	}
	return result;
}
