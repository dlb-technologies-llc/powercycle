import { describe, expect, test } from "bun:test";
import * as a from "../src/engine/actions";
import { estimateMax, percentOf, plateChange, platesFor } from "../src/engine/maths";
import * as q from "../src/engine/query";
import { type Data, defaultSettings, emptyData } from "../src/engine/types";
import { prime } from "../src/programs/prime";

const MAXES = { squat: 315, bench: 225, deadlift: 405, press: 135 };
const T = 1_800_000_000_000;
const fresh = () => a.startCycle(emptyData(), prime, "lb", MAXES, T);
const cycleOf = (d: Data) => q.activeCycle(d) ?? expect.unreachable();
const sessionOf = (d: Data) => q.activeSession(d) ?? expect.unreachable();
const now = (d: Data) => q.currentSet(d, sessionOf(d)) ?? expect.unreachable();
const done = (d: Data, t = T, change = {}) => a.completeSet(a.editSet(d, now(d).id, change, t), now(d).id, t);
const started = (round = 0, day = 0, d = fresh()) => a.startSession(d, round, day, T);

describe("weights", () => {
	test("every PRIME round, from a 315 squat, matches hand-worked numbers", () => {
		const weights = [0, 1, 2, 3].map((r) =>
			a
				.planSession(fresh(), cycleOf(fresh()), r, 0, T)
				.sets.filter((s) => s.kind === "main")
				.map((s) => s.weight),
		);
		expect(weights).toEqual([
			[140, 175, 205, 235, 270, 270],
			[160, 190, 220, 250, 285, 285],
			[160, 220, 250, 270, 285, 300],
			[160, 190, 220, 220, 220, 220],
		]);
	});
	test("rounding ignores float noise and respects the unit", () => {
		expect(percentOf(250, 0.55, "lb")).toBe(140); // 137.5 rounds up
		expect(percentOf(142.5, 0.85, "kg")).toBe(120);
	});
	test("plates", () => {
		const lb = defaultSettings("lb");
		expect(platesFor(270, lb).side).toEqual([45, 45, 10, 10, 2.5]);
		expect(platesFor(45, lb)).toEqual({ side: [], short: 0, belowBar: false });
		expect(platesFor(40, lb).belowBar).toBe(true);
		expect(platesFor(142.5, defaultSettings("kg")).side).toEqual([25, 25, 10, 1.25]);
		expect(platesFor(50, { bar: 45, plates: [45, 10] })).toMatchObject({ side: [], short: 5 });
	});
	test("every loadable weight adds up", () => {
		for (const unit of ["lb", "kg"] as const) {
			const s = defaultSettings(unit);
			for (let w = s.bar; w <= 700; w += unit === "lb" ? 5 : 2.5)
				expect(s.bar + 2 * platesFor(w, s).side.reduce((x, y) => x + y, 0)).toBe(w);
		}
	});
	test("plate changes work from the outside in", () => {
		expect(plateChange([45, 45, 5], [45, 45, 10, 10, 2.5])).toEqual({ off: [5], on: [10, 10, 2.5] });
		expect(plateChange([45, 10, 5], [45])).toEqual({ off: [5, 10], on: [] });
	});
	test("max estimate", () => {
		expect(estimateMax(300, 1)).toBe(300);
		expect(estimateMax(300, 0)).toBe(0);
		expect(estimateMax(270, 5)).toBe(315);
	});
});

describe("a workout", () => {
	test("is the main lift and secondary only", () => {
		const d = started();
		expect(q.exercisesOf(d, sessionOf(d).id).map((e) => [e.name, e.sets.length])).toEqual([
			["Squat", 6],
			["Pause squat", 6],
		]);
	});
	test("runs start to finish on Done alone, and records the plan", () => {
		let d = started();
		for (let i = 0; i < 12; i++) d = done(d, T + i);
		expect(q.currentSet(d, sessionOf(d))).toBeNull();
		expect(d.rest).toBeNull();
		expect(Object.values(d.sets).every((s) => s.status === "done" && s.weight === s.planWeight && s.doneAt)).toBe(true);
	});
	test("rest is short after light sets, full after heavy ones", () => {
		let d = done(started());
		expect(d.rest).toMatchObject({ total: 60, endsAt: T + 60_000 });
		for (let i = 0; i < 3; i++) d = done(d);
		expect(d.rest?.total).toBe(180);
	});
	test("tapping Done twice on one set logs it once", () => {
		const d = started();
		const id = now(d).id;
		const once = a.completeSet(d, id, T);
		expect(a.completeSet(once, id, T + 5)).toBe(once);
	});
	test("a changed secondary weight fills the remaining sets; the main lift's plan stays", () => {
		let d = started();
		d = done(d, T, { weight: 150 });
		expect(now(d).weight).toBe(175);
		d = a.skipExercise(d, sessionOf(d).id, 0, T);
		d = done(d, T, { weight: 155, reps: 8 });
		expect(now(d)).toMatchObject({ exercise: "Pause squat", weight: 155, reps: 8, planWeight: 190 });
	});
	test("skipping moves on and is recorded as skipped", () => {
		let d = started();
		d = a.skipSet(d, now(d).id, T);
		expect(now(d).idx).toBe(1);
		d = a.skipExercise(d, sessionOf(d).id, 0, T);
		expect(now(d).exercise).toBe("Pause squat");
		expect(Object.values(d.sets).filter((s) => s.status === "skipped")).toHaveLength(6);
	});
	test("you can switch between exercises without losing sets", () => {
		let d = done(started());
		d = a.focusExercise(d, sessionOf(d).id, 1, T);
		for (let i = 0; i < 6; i++) d = done(d);
		expect(now(d)).toMatchObject({ exercise: "Squat", idx: 1 });
	});
	test("extras are added on request, three sets at a time", () => {
		let d = done(started());
		d = a.skipRemaining(d, sessionOf(d).id, T);
		d = a.addExtra(d, sessionOf(d).id, "quads", T);
		expect(now(d)).toMatchObject({ exercise: "Leg extension", kind: "extra", weight: 80, reps: 10 });
		expect(q.exercisesOf(d, sessionOf(d).id).at(-1)?.sets).toHaveLength(3);
	});
	test("a workout with nothing done leaves no trace", () => {
		const d = started();
		const ended = a.finishSession(d, sessionOf(d).id, T);
		expect([ended.sessions, ended.sets]).toEqual([{}, {}]);
	});
	test("swapping keeps finished sets under the old name", () => {
		let d = started();
		d = a.focusExercise(d, sessionOf(d).id, 1, T);
		d = a.swapExercise(done(d), sessionOf(d).id, 1, "Box squat", T);
		expect(q.exercisesOf(d, sessionOf(d).id)[1]?.sets.map((s) => s.exercise)).toEqual([
			"Pause squat",
			...Array(5).fill("Box squat"),
		]);
	});
	test("an abandoned workout closes itself at the last set", () => {
		const d = done(started(), T + 1000);
		expect(a.closeStale(d, T + 3_600_000)).toBe(d);
		const closed = a.closeStale(d, T + 13 * 3_600_000);
		expect(Object.values(closed.sessions)[0]?.endedAt).toBe(T + 1000);
	});
});

test("undo reverses one action and keeps later corrections", () => {
	const one = done(started());
	const id = one.rest?.setId ?? "";
	const skipped = a.skipRemaining(one, sessionOf(one).id, T);
	const fixed = a.changeSettings(a.editSet(skipped, id, { reps: 7 }, T), { bar: 35 });
	const back = a.revert(fixed, one, skipped);
	expect(back.sets[id]).toMatchObject({ status: "done", reps: 7 });
	expect(now(back).idx).toBe(1);
	expect(back.settings.bar).toBe(35);
	expect(back.rest).toEqual(one.rest);
});

test("a light warm-up is never less than the bar", () => {
	const d = a.startCycle(emptyData(), prime, "lb", { ...MAXES, press: 65 }, T);
	expect(a.planSession(d, cycleOf(d), 0, 3, T).sets[0]?.weight).toBe(45);
});

describe("autofill", () => {
	const secondary = (sets: [number, number][]) => {
		let d = started();
		d = a.skipExercise(d, sessionOf(d).id, 0, T);
		for (const [weight, reps] of sets) d = done(d, T, { weight, reps });
		return a.startSession(a.finishSession(d, sessionOf(d).id, T), 1, 0, T + 1);
	};
	const next = (d: Data) => q.exercisesOf(d, sessionOf(d).id)[1]?.sets[0];
	test("uses last time's weight and reps", () =>
		expect(
			next(
				secondary([
					[155, 8],
					[155, 7],
				]),
			),
		).toMatchObject({ weight: 155, reps: 8 }));
	test("goes up after hitting the top of the range on every set", () =>
		expect(
			next(
				secondary([
					[155, 10],
					[155, 10],
					[155, 10],
				]),
			),
		).toMatchObject({ weight: 160, reps: 6 }));
	test("remembers a swapped exercise", () => {
		let d = started();
		d = a.swapExercise(d, sessionOf(d).id, 1, "Box squat", T);
		d = done(a.skipExercise(d, sessionOf(d).id, 0, T));
		d = a.startSession(a.finishSession(d, sessionOf(d).id, T), 1, 0, T + 1);
		expect(next(d)?.exercise).toBe("Box squat");
	});
});

describe("the cycle", () => {
	const finish = (d: Data, round: number, day: number, change = {}) => {
		const s = done(a.startSession(d, round, day, T), T, change);
		return a.finishSession(s, sessionOf(s).id, T);
	};
	test("one main set moves it on; skipping the main lift doesn't", () => {
		const d = fresh();
		expect(q.nextWorkout(finish(d, 0, 0), cycleOf(d))).toEqual({ round: 0, day: 1 });
		let s = a.startSession(d, 0, 0, T);
		s = done(a.skipExercise(s, sessionOf(s).id, 0, T));
		s = a.finishSession(s, sessionOf(s).id, T);
		expect(q.nextWorkout(s, cycleOf(s))).toEqual({ round: 0, day: 0 });
		expect(q.nextWorkout(a.passWorkout(s, 0, 0, T), cycleOf(s))).toEqual({ round: 0, day: 1 });
	});
	test("ends after 16 workouts, in any order", () => {
		let d = fresh();
		for (const day of [3, 2, 1, 0]) for (const round of [0, 1, 2, 3]) d = finish(d, round, day);
		expect(q.nextWorkout(d, cycleOf(d))).toBeNull();
	});
	const amrap = (reps: number) => {
		let d = started();
		for (let i = 0; i < 4; i++) d = a.skipSet(d, now(d).id, T);
		return done(d, T, { reps });
	};
	test("any strong rep-out raises the max, and says which set", () => {
		const d = amrap(8);
		expect(q.suggestMaxes(d, cycleOf(d)).bench).toEqual({ current: 225, suggested: 225, from: null });
		expect(q.suggestMaxes(d, cycleOf(d)).squat).toMatchObject({
			current: 315,
			suggested: 340,
			from: { weight: 270, reps: 8 },
		});
	});
	test("hitting the minimum keeps the max, a clear miss lowers it, high reps don't count", () => {
		const at = (reps: number) => {
			const d = amrap(reps);
			return q.suggestMaxes(d, cycleOf(d)).squat.suggested;
		};
		expect([at(5), at(4), at(2), at(0), at(15)]).toEqual([315, 315, 290, 315, 315]);
	});
	test("switching units swaps the plates", () => {
		const d = a.startCycle(fresh(), prime, "kg", { squat: 140, bench: 100, deadlift: 180, press: 60 }, T);
		expect(d.settings).toMatchObject({ unit: "kg", bar: 20 });
		expect(Object.values(d.cycles).filter((c) => c.endedAt === null)).toHaveLength(1);
	});
});

test("rounds are described in plain words", () => {
	expect(prime.rounds.map((r) => q.roundGoal(r.sets).short)).toEqual(["5 reps", "3 reps", "1 rep", "Light"]);
});
