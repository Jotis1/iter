// Corrects an answer and saves it (design.md of lesson-reader, decision 5). The grading happens here, on the server:
// the browser never has the solution before answering, and whatever it says about being right is not trusted.
import { activityType } from "me.jotis.iter.content";
import { visibleActivities } from "@/features/reader/content";
import type { PrismaClient } from "@/lib/generated/prisma/client";

/** What answering returns: the correction, or why nothing was saved. */
export type AnswerResult =
	| { ok: true; correct: boolean; feedback: unknown }
	| { ok: false; reason: "session" | "not-found" | "invalid" };

/**
 * Grades `answer` to the activity and saves it for `userId`, the user of the session (never one the request names).
 * Without a user, for an activity that is not visible, or with an answer the activity does not accept, nothing is saved.
 */
export async function recordAnswer(
	prisma: PrismaClient,
	userId: string | null,
	activityId: string,
	answer: unknown,
): Promise<AnswerResult> {
	if (!userId) return { ok: false, reason: "session" };
	const activity = await prisma.activity.findFirst({
		where: {
			id: activityId,
			retiredAt: null,
			concept: {
				retiredAt: null,
				unit: { retiredAt: null, module: { retiredAt: null, course: { retiredAt: null } } },
			},
		},
		select: { type: true, data: true, concept: { select: { unitId: true, sectionId: true } } },
	});
	if (!activity) return { ok: false, reason: "not-found" };
	// The section and its parents are visible only if the activity is among the visible ones of its unit
	const sections = (await visibleActivities(prisma, [activity.concept.unitId])).get(
		activity.concept.unitId,
	);
	if (!sections?.get(activity.concept.sectionId)?.includes(activityId))
		return { ok: false, reason: "not-found" };
	const type = activityType(activity.type);
	if (!type) return { ok: false, reason: "not-found" };
	const checked = type.checkAnswer(activity.data, answer);
	if (!checked.ok) return { ok: false, reason: "invalid" };
	const { correct, feedback } = type.grade(activity.data, checked.answer);
	await prisma.activityAnswer.create({
		data: { userId, activityId, correct, answer: checked.answer as object },
	});
	return { ok: true, correct, feedback };
}
