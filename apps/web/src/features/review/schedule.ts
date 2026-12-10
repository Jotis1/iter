// When each concept comes back (specs/spaced-repetition). Leitner boxes worked out from the answers already saved,
// so the same history always gives the same schedule and nothing is stored apart (design, decision 1).

/** Days until a concept in box 1 to 5 comes back, counted from the answer that left it there. */
export const INTERVALS = [1, 3, 7, 16, 35] as const;

export type Box = 1 | 2 | 3 | 4 | 5;

/** An answer of one account, as the schedule needs it. */
export type ScheduledAnswer = { conceptId: string; activityId: string; correct: boolean; at: Date };

/** Where a concept stands: its box and the day it is due, as a day number (see `dayOf`). */
export type Slot = { box: Box; due: number };

const TIME_ZONE = "Europe/Madrid";
const DAY_MS = 86_400_000;
const calendar = new Intl.DateTimeFormat("en-CA", {
	timeZone: TIME_ZONE,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

/** The calendar day of an instant in mainland Spain, as a number of days since 1970-01-01 (design, decision 2). */
export function dayOf(date: Date): number {
	const parts = Object.fromEntries(calendar.formatToParts(date).map((p) => [p.type, p.value]));
	return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY_MS;
}

const due = (day: number, box: Box) => day + (INTERVALS[box - 1] as number);

/**
 * The box and due day of every concept with answers. The first answer puts a concept in box 1; a wrong answer sends it
 * back to box 1; a right answer moves it up one box, up to 5, only when it was already due. `answers` go in the order
 * they were given.
 */
export function schedule(answers: readonly ScheduledAnswer[]): Map<string, Slot> {
	const slots = new Map<string, Slot>();
	for (const answer of answers) {
		const day = dayOf(answer.at);
		const slot = slots.get(answer.conceptId);
		if (!slot || !answer.correct) slots.set(answer.conceptId, { box: 1, due: due(day, 1) });
		else if (day >= slot.due) {
			const box = Math.min(slot.box + 1, 5) as Box;
			slots.set(answer.conceptId, { box, due: due(day, box) });
		}
	}
	return slots;
}

/**
 * Which activity of a concept to ask in a review, of whatever type (specs/spaced-repetition, «Qué actividad se
 * pregunta»): the first one never answered, or else the one whose last answer is oldest. `activities` go in reading
 * order, which breaks ties.
 */
export function pickActivity(
	activities: readonly string[],
	answers: readonly ScheduledAnswer[],
): string | undefined {
	const last = new Map<string, number>();
	for (const answer of answers) {
		const time = answer.at.getTime();
		if ((last.get(answer.activityId) ?? Number.NEGATIVE_INFINITY) < time)
			last.set(answer.activityId, time);
	}
	let best: string | undefined;
	let bestTime = Number.POSITIVE_INFINITY;
	for (const activity of activities) {
		const time = last.get(activity) ?? Number.NEGATIVE_INFINITY;
		if (time < bestTime) {
			best = activity;
			bestTime = time;
		}
	}
	return best;
}
