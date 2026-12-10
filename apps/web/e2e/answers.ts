import { randomUUID } from "node:crypto";
import pg from "pg";
import { E2E_DATABASE_URL } from "./setup";

// Answers given days ago, written straight in the e2e database: the review only has something due once time has
// passed, and the e2e cannot wait for it.

/** An answer of `userId` to `activityId`, `daysAgo` days ago at the same time of day. */
export type PastAnswer = { activityId: string; correct: boolean; daysAgo: number };

/** Writes the answers, with the first option marked when right and the second when wrong. */
export async function answerInThePast(userId: string, answers: PastAnswer[]) {
	const db = new pg.Client({ connectionString: E2E_DATABASE_URL });
	await db.connect();
	try {
		for (const { activityId, correct, daysAgo } of answers)
			await db.query(
				'insert into activity_answer (id, "userId", "activityId", answer, correct, "answeredAt") values ($1, $2, $3, $4, $5, $6)',
				[
					randomUUID(),
					userId,
					activityId,
					JSON.stringify({ selected: [correct ? 0 : 1] }),
					correct,
					new Date(Date.now() - daysAgo * 86_400_000),
				],
			);
	} finally {
		await db.end();
	}
}
