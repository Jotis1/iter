"use server";
// The server action an activity calls when the person presses «Comprobar». The user comes from the session, never
// from the request; without a session nothing is saved (specs/study-progress, «Progreso privado»).
import { optionalSession } from "@/features/auth/session";
import { db } from "@/lib/db";
import { type AnswerResult, recordAnswer } from "./record-answer";

/** Grades and saves the answer of the person of the session to `activityId`. */
export async function answerActivity(activityId: string, answer: unknown): Promise<AnswerResult> {
	if (typeof activityId !== "string") return { ok: false, reason: "not-found" };
	const session = await optionalSession();
	return recordAnswer(db(), session?.user.id ?? null, activityId, answer);
}
