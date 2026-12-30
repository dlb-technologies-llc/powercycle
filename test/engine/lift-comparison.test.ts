import { describe, expect, test } from "bun:test";
import { compareLift } from "../../src/engine/lift-comparison";
import { maxHistory } from "../../src/engine/progress";
import { completeSet, editSet, finishRamp, skipSet } from "../../src/engine/sets";
import { finishSession, startCycle, startSession } from "../../src/engine/start-finish";
import type { Data } from "../../src/engine/types";
import { findMaxes } from "../../src/programs/prime";
import { done, fresh, MAXES, now, sessionOf, T } from "./training";

const DAY = 86_400_000;
type Result = { weight?: number; reps: number };
/** A squat workout in this round on this day, with this all-out set. Left open. */
const squat = (d: Data, round: number, day: number, result: Result | null) => {
	let next = startSession(d, round, 0, T + day * DAY);
	for (let i = 0; i < 5; i++) next = done(next, T + day * DAY);
	return result ? done(next, T + day * DAY, result) : skipSet(next, now(next).id, T + day * DAY);
};
const finished = (d: Data) => finishSession(d, sessionOf(d).id, sessionOf(d).startedAt);
const compared = (d: Data) => compareLift(d, sessionOf(d));
const NOTHING = { unit: "lb" as const, estimate: null, bestForReps: null };

describe("how the lift went", () => {
	test("the first time, there's nothing to compare with", () => {
		expect(compared(squat(fresh(), 0, 0, { reps: 5 }))).toEqual({
			...NOTHING,
			estimate: { max: 315, before: null, isBest: false },
		});
	});
	test("compares rounds by the max their all-out sets point to", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 6 })); // 324
		expect(compared(squat(first, 1, 7, { weight: 285, reps: 5 }))).toEqual({
			unit: "lb",
			estimate: { max: 335, before: { max: 325, at: T }, isBest: true }, // 332.5
			bestForReps: { weight: 285, reps: 5 },
		});
		// Heavier, but it points to a lower max.
		expect(compared(squat(first, 1, 7, { weight: 285, reps: 3 }))).toMatchObject({
			estimate: { max: 315, isBest: false },
		});
	});
	test("without an all-out set there's nothing honest to say, and it's not what you're compared with", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 6 }));
		const skipped = squat(first, 1, 7, null);
		expect(compared(skipped)).toEqual(NOTHING);
		expect(compared(squat(finished(skipped), 2, 14, { weight: 300, reps: 2 })).estimate?.before?.at).toBe(T);
	});
	test("a missed rep, or too many to go by, doesn't count", () => {
		const first = finished(squat(fresh(), 0, 0, { reps: 6 }));
		expect(compared(squat(first, 1, 7, { reps: 0 }))).toEqual(NOTHING);
		expect(compared(squat(first, 1, 7, { reps: 14 }))).toEqual(NOTHING);
	});
	test("your best is against every time, not just the last", () => {
		let d = finished(squat(fresh(), 0, 0, { weight: 270, reps: 9 })); // 351
		d = finished(squat(d, 1, 7, { weight: 285, reps: 3 })); // 313.5
		expect(compared(squat(d, 2, 14, { weight: 300, reps: 3 }))).toMatchObject({
			estimate: { max: 330, before: { max: 315 }, isBest: false },
			bestForReps: { weight: 300, reps: 3 },
		});
	});
	test("matching your best isn't beating it", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 6 }));
		expect(compared(squat(first, 0, 7, { weight: 270, reps: 6 }))).toMatchObject({
			estimate: { isBest: false },
			bestForReps: null,
		});
	});
	test("a rep count you've never done isn't called a best", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 8 }));
		expect(compared(squat(first, 2, 7, { weight: 300, reps: 2 })).bestForReps).toBeNull();
	});
	test("an all-out single can be your heaviest, but never makes your max look lower", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 6 }));
		const single = squat(first, 2, 7, { weight: 300, reps: 1 });
		expect(compared(single)).toEqual(NOTHING);
		const later = finished(single);
		expect(compared(squat(later, 2, 14, { weight: 305, reps: 1 }))).toEqual({
			unit: "lb",
			estimate: null,
			bestForReps: { weight: 305, reps: 1 },
		});
		expect(compared(squat(later, 0, 14, { weight: 270, reps: 6 })).estimate?.before?.at).toBe(T);
	});
	test("a cycle in kilos is compared with one in pounds", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 6 }));
		const kilos = startCycle(first, findMaxes, "kg", { ...MAXES, squat: 145 }, T + DAY);
		let d = startSession(kilos, 0, 0, T + 2 * DAY);
		const { id } = now(d);
		d = editSet(completeSet(d, id, T + 2 * DAY), id, { weight: 130, reps: 3, rpe: 8 }, T + 2 * DAY);
		d = finishRamp(d, sessionOf(d).id, T + 2 * DAY);
		expect(compared(d)).toMatchObject({ unit: "kg", estimate: { max: 152.5, before: { max: 147.5 }, isBest: true } });
	});
	test("while finding a max, only your top set counts, the same one your max comes from", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 5 })); // 315
		let d = startSession(startCycle(first, findMaxes, "lb", MAXES, T + DAY), 0, 0, T + 2 * DAY);
		for (const result of [
			{ weight: 300, reps: 5, rpe: 8 }, // 370
			{ weight: 315, reps: 1, rpe: 9 }, // 335
		]) {
			const { id } = now(d);
			d = editSet(completeSet(d, id, T + 2 * DAY), id, result, T + 2 * DAY);
		}
		expect(compared(finishRamp(d, sessionOf(d).id, T + 2 * DAY)).estimate?.max).toBe(335);
	});
	test("an easy set while finding a max says nothing", () => {
		const first = finished(squat(fresh(), 0, 0, { reps: 6 }));
		const d = startSession(startCycle(first, findMaxes, "lb", MAXES, T + DAY), 0, 0, T + 2 * DAY);
		const ended = finishRamp(done(d, T + 2 * DAY), sessionOf(d).id, T + 2 * DAY);
		expect(compared(ended)).toEqual(NOTHING);
	});
	test("the summary and the chart agree, whatever RPE you gave", () => {
		const first = finished(squat(fresh(), 0, 0, { weight: 270, reps: 6 }));
		const open = squat(first, 1, 7, { weight: 285, reps: 4 });
		const last = Object.values(open.sets).find((s) => s.weight === 285 && s.reps === 4);
		const rated = editSet(open, last?.id ?? "", { rpe: 8 }, T + 7 * DAY);
		const { estimate } = compared(rated);
		expect(estimate?.max).toBe(340); // 285 x (4 + 2)
		expect(maxHistory(finished(rated)).squat.at(-1)?.max).toBe(340);
	});
});
