import { describe, expect, test } from "bun:test";
import { nextWorkout, roundGoal, workoutStatus } from "../../src/engine/cycle";
import { suggestMaxes } from "../../src/engine/maxes";
import { skipExercise, skipSet } from "../../src/engine/sets";
import { finishSession, skipWorkout, startCycle, startSession } from "../../src/engine/start-finish";
import type { Data } from "../../src/engine/types";
import { prime } from "../../src/programs/prime";
import { cycleOf, done, fresh, now, sessionOf, started, T } from "./training";

describe("the cycle", () => {
	const finish = (d: Data, round: number, day: number, change = {}) => {
		const s = done(startSession(d, round, day, T), T, change);
		return finishSession(s, sessionOf(s).id, T);
	};
	test("one main set moves it on; skipping the main lift doesn't", () => {
		const d = fresh();
		expect(nextWorkout(finish(d, 0, 0), cycleOf(d))).toEqual({ round: 0, day: 1 });
		let s = startSession(d, 0, 0, T);
		s = done(skipExercise(s, sessionOf(s).id, 0, T));
		s = finishSession(s, sessionOf(s).id, T);
		expect(nextWorkout(s, cycleOf(s))).toEqual({ round: 0, day: 0 });
		expect(nextWorkout(skipWorkout(s, 0, 0, T), cycleOf(s))).toEqual({ round: 0, day: 1 });
	});
	test("ends after 16 workouts, in any order", () => {
		let d = fresh();
		for (const day of [3, 2, 1, 0]) for (const round of [0, 1, 2, 3]) d = finish(d, round, day);
		expect(nextWorkout(d, cycleOf(d))).toBeNull();
	});
	const amrap = (reps: number) => {
		let d = started();
		for (let i = 0; i < 5; i++) d = skipSet(d, now(d).id, T);
		return done(d, T, { reps });
	};
	test("any strong rep-out raises the max, and says which set", () => {
		const d = amrap(8);
		expect(suggestMaxes(d, cycleOf(d)).bench).toEqual({ current: 225, suggested: 225, from: null });
		expect(suggestMaxes(d, cycleOf(d)).squat).toMatchObject({
			current: 315,
			suggested: 330, // 342 estimated, held to 5%
			from: { weight: 270, reps: 8 },
		});
	});
	test("hitting the minimum keeps the max, a clear miss lowers it, high reps don't count", () => {
		const at = (reps: number) => {
			const d = amrap(reps);
			return suggestMaxes(d, cycleOf(d)).squat.suggested;
		};
		expect([at(5), at(4), at(2), at(0), at(15)]).toEqual([315, 315, 290, 315, 315]);
	});
	test("the heaviest all-out set decides a raise", () => {
		let d = amrap(8);
		d = startSession(finishSession(d, sessionOf(d).id, T), 2, 0, T);
		for (let i = 0; i < 5; i++) d = skipSet(d, now(d).id, T);
		d = done(d, T, { reps: 1 }); // 95% for one: the max stands, whatever lighter sets suggest
		expect(suggestMaxes(d, cycleOf(d)).squat.suggested).toBe(315);
	});
	test("switching units swaps the bar", () => {
		const d = startCycle(fresh(), prime, "kg", { squat: 140, bench: 100, deadlift: 180, press: 60 }, T);
		expect(d.settings).toMatchObject({ unit: "kg", bar: 20 });
		expect(Object.values(d.cycles).filter((c) => c.endedAt === null)).toHaveLength(1);
	});
});

test("rounds are described in plain words", () => {
	expect(prime.rounds.map((r) => roundGoal(r.sets).short)).toEqual(["5 reps", "3 reps", "1 rep", "Light"]);
});

test("a skipped workout counts as done once you go back and train it", () => {
	let d = skipWorkout(fresh(), 0, 0, T);
	expect(workoutStatus(d, cycleOf(d), 0, 0)).toBe("skipped");
	d = done(startSession(d, 0, 0, T));
	expect(workoutStatus(d, cycleOf(d), 0, 0)).toBe("skipped"); // not until it's finished
	expect(workoutStatus(finishSession(d, sessionOf(d).id, T), cycleOf(d), 0, 0)).toBe("done");
});
