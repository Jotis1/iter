import { describe, expect, it } from "vitest";
import { dayOf, pickActivity, type ScheduledAnswer, schedule } from "@/features/review/schedule";

// specs/spaced-repetition: «Cajas e intervalos», «Primera respuesta», «Fallo», «Acierto», «Calendario calculado» and
// «Qué actividad se pregunta». Times are noon in Madrid unless a test is about midnight.

const at = (day: string, time = "12:00:00+01:00") => new Date(`${day}T${time}`);
const answer = (
	day: string,
	correct: boolean,
	activityId = "c/test-1",
	conceptId = "c",
): ScheduledAnswer => ({
	conceptId,
	activityId,
	correct,
	at: at(day),
});
const dayNumber = (day: string) => dayOf(at(day));
const slotOf = (answers: ScheduledAnswer[], conceptId = "c") => schedule(answers).get(conceptId);

describe("dayOf", () => {
	it("counts calendar days in Madrid, not in UTC", () => {
		// 23:30 UTC on 28 March is 00:30 on 29 March in Madrid (UTC+1)
		expect(dayOf(new Date("2026-03-28T23:30:00Z"))).toBe(dayNumber("2026-03-29"));
		// 22:30 UTC on 24 October is 00:30 on 25 October in Madrid, still on summer time (UTC+2)
		expect(dayOf(new Date("2026-10-24T22:30:00Z"))).toBe(dayNumber("2026-10-25"));
		expect(dayOf(new Date("2026-10-24T21:30:00Z"))).toBe(dayNumber("2026-10-24"));
	});

	it("gives consecutive numbers to consecutive days, across the change of time", () => {
		expect(dayNumber("2026-03-30") - dayNumber("2026-03-28")).toBe(2);
		expect(dayNumber("2026-10-26") - dayNumber("2026-10-24")).toBe(2);
	});
});

describe("schedule", () => {
	it("puts a concept in box 1, due the next day, with its first answer, even when right", () => {
		expect(slotOf([answer("2026-03-02", true)])).toEqual({ box: 1, due: dayNumber("2026-03-03") });
	});

	it("puts a concept in box 1 with a first answer of another type, even when wrong («Primera respuesta de otro tipo»)", () => {
		expect(slotOf([answer("2026-03-02", false, "c/ordering-1")])).toEqual({
			box: 1,
			due: dayNumber("2026-03-03"),
		});
	});

	it("leaves out concepts with no answers", () => {
		expect(slotOf([answer("2026-03-02", true)], "other")).toBeUndefined();
	});

	it("moves a due concept up one box when right, with the interval of the new box", () => {
		// box 1 on 2 March, due 3 March; right on 3 → box 2, due 6; right on 6 → box 3, due 13
		const answers = [answer("2026-03-02", false), answer("2026-03-03", true), answer("2026-03-06", true)];
		expect(slotOf(answers)).toEqual({ box: 3, due: dayNumber("2026-03-13") });
	});

	it("counts a box 3 from the day of the answer that left it there", () => {
		const answers = [answer("2026-02-25", true), answer("2026-02-27", true), answer("2026-03-02", true)];
		expect(slotOf(answers)).toEqual({ box: 3, due: dayNumber("2026-03-09") });
	});

	it("moves an overdue concept up from the day it is answered", () => {
		const answers = [answer("2026-03-02", true), answer("2026-03-20", true)];
		expect(slotOf(answers)).toEqual({ box: 2, due: dayNumber("2026-03-23") });
	});

	it("sends a concept back to box 1 on a wrong answer, even before it is due", () => {
		const climb = ["2026-01-01", "2026-01-02", "2026-01-05", "2026-01-12"].map((d) => answer(d, true));
		expect(slotOf(climb)?.box).toBe(4);
		expect(slotOf([...climb, answer("2026-01-14", false, "c/test-2")])).toEqual({
			box: 1,
			due: dayNumber("2026-01-15"),
		});
	});

	it("does not move a concept that is not due yet on a right answer", () => {
		const answers = [
			answer("2026-03-02", true, "c/test-1"),
			answer("2026-03-02", true, "c/test-2"),
			answer("2026-03-02", true, "c/test-3"),
		];
		expect(slotOf(answers)).toEqual({ box: 1, due: dayNumber("2026-03-03") });
	});

	it("keeps a concept in box 5 when right, due 35 days later", () => {
		const days = ["2026-01-01", "2026-01-02", "2026-01-05", "2026-01-12", "2026-01-28", "2026-03-04"];
		const answers = days.map((d) => answer(d, true));
		expect(slotOf(answers.slice(0, 5))).toEqual({ box: 5, due: dayNumber("2026-03-04") });
		expect(slotOf(answers)).toEqual({ box: 5, due: dayNumber("2026-04-08") });
	});

	it("gives the same schedule for the same history", () => {
		const answers = [answer("2026-03-02", true), answer("2026-03-03", false, "c/test-2", "c")];
		expect(schedule(answers)).toEqual(schedule(answers));
	});

	it("keeps concepts apart", () => {
		const slots = schedule([
			answer("2026-03-02", false, "a/t", "a"),
			answer("2026-03-02", true, "b/t", "b"),
		]);
		expect(slots.size).toBe(2);
	});
});

describe("pickActivity", () => {
	it("asks the test answered longest ago", () => {
		const answers = [answer("2026-03-01", true, "c/test-2"), answer("2026-03-07", true, "c/test-1")];
		expect(pickActivity(["c/test-1", "c/test-2"], answers)).toBe("c/test-2");
	});

	it("asks a test never answered before any answered one", () => {
		const answers = [answer("2026-03-01", true, "c/test-1"), answer("2026-03-02", true, "c/test-2")];
		expect(pickActivity(["c/test-1", "c/test-2", "c/test-3"], answers)).toBe("c/test-3");
	});

	it("goes by the last answer of each test, and by order on a tie", () => {
		const answers = [
			answer("2026-03-01", true, "c/test-1"),
			answer("2026-03-02", true, "c/test-2"),
			answer("2026-03-05", true, "c/test-1"),
		];
		expect(pickActivity(["c/test-1", "c/test-2"], answers)).toBe("c/test-2");
		expect(pickActivity(["c/test-1", "c/test-2"], [])).toBe("c/test-1");
	});

	it("asks the activity answered longest ago, whatever its type («Rotación»)", () => {
		const answers = [
			answer("2026-03-09", true, "c/test-1"),
			answer("2026-03-03", true, "c/true-false-1"),
		];
		expect(pickActivity(["c/test-1", "c/true-false-1"], answers)).toBe("c/true-false-1");
	});

	it("asks nothing when the concept has no tests", () => {
		expect(pickActivity([], [])).toBeUndefined();
	});
});
