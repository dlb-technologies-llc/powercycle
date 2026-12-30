import { describe, expect, test } from "bun:test";
import { nextWorkout } from "../../src/engine/cycle";
import { suggestMaxes } from "../../src/engine/maxes";
import { sessionExercises } from "../../src/engine/session";
import { completeSet, editSet, finishRamp } from "../../src/engine/sets";
import { finishSession, startCycle, startSession } from "../../src/engine/start-finish";
import { Data, emptyData } from "../../src/engine/types";
import { revert } from "../../src/engine/undo";
import { findMaxes } from "../../src/programs/prime";
import { cycleOf, done, MAXES, now, sessionOf, T } from "./training";

describe("finding your maxes", () => {
	const ramping = () => startSession(startCycle(emptyData(), findMaxes, "lb", MAXES, T), 0, 0, T);
	const ramp = (d: Data) => sessionExercises(d, sessionOf(d).id)[0]?.sets ?? [];
	const lift = (d: Data, change: { weight?: number; reps?: number; rpe?: number }) => {
		const { id } = now(d);
		return editSet(completeSet(d, id, T), id, change, T);
	};
	const topped = (d: Data) => finishRamp(d, sessionOf(d).id, T);

	test("starts with one light set and offers another after each", () => {
		let d = ramping();
		expect(ramp(d).map((s) => [s.weight, s.reps])).toEqual([[125, 5]]);
		d = done(d);
		expect(ramp(d).map((s) => [s.weight, s.status])).toEqual([
			[125, "done"],
			[170, "pending"],
		]);
		for (let i = 0; i < 9; i++) d = done(d);
		expect(ramp(d)).toHaveLength(11); // never runs out
	});
	test("jumps follow what you lifted, and shrink once a set is hard", () => {
		expect(now(lift(ramping(), { weight: 95 })).weight).toBe(130);
		expect(now(lift(ramping(), { weight: 95, rpe: 8 })).weight).toBe(100);
	});
	test("your own weight for the next set is kept", () => {
		let d = done(ramping());
		d = done(editSet(d, now(d).id, { weight: 150 }, T));
		expect(ramp(d)[1]).toMatchObject({ weight: 150, status: "done" });
	});
	test("stopping leaves no skipped set, and undo brings the offer back", () => {
		const before = lift(done(ramping()), { weight: 185, reps: 3, rpe: 8 });
		const after = topped(before);
		expect(ramp(after).map((s) => s.status)).toEqual(["done", "done"]);
		expect(now(after).kind).toBe("secondary");
		expect(revert(after, before, after)).toEqual(before);
	});
	test("the max counts reps left, and sets today's second lift", () => {
		const d = topped(lift(ramping(), { weight: 185, reps: 3, rpe: 8 }));
		expect(suggestMaxes(d, cycleOf(d)).squat).toMatchObject({ suggested: 215, from: { weight: 185 } }); // 185 x (1 + 5/30)
		expect(now(d).weight).toBeLessThan(now(topped(done(ramping(), T, { weight: 400 }))).weight);
	});
	test("a true single is taken at face value, and a missed rep doesn't count", () => {
		let d = lift(ramping(), { weight: 225, reps: 1, rpe: 10 });
		d = topped(lift(d, { weight: 235, reps: 0 }));
		expect(suggestMaxes(d, cycleOf(d)).squat.suggested).toBe(225);
	});
	test("lifts you didn't test keep the guess", () => {
		const d = topped(lift(ramping(), { weight: 185, reps: 3, rpe: 8 }));
		expect(suggestMaxes(d, cycleOf(d)).bench).toEqual({ current: 225, suggested: 225, from: null });
	});
	test("four workouts, then the real cycle is built on the result", () => {
		let d = startCycle(emptyData(), findMaxes, "lb", MAXES, T);
		for (let day = 0; day < 4; day++) {
			d = topped(lift(startSession(d, 0, day, T), { weight: 135, reps: 3, rpe: 9 }));
			d = finishSession(d, sessionOf(d).id, T);
		}
		expect(Data.parse(d)).toEqual(d);
		expect(nextWorkout(d, cycleOf(d))).toBeNull();
		const found = suggestMaxes(d, cycleOf(d));
		expect(found.press.suggested).toBe(155);
	});
});
