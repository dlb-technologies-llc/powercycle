import { describe, expect, test } from "bun:test";
import * as a from "../src/engine/actions";
import { estimateMax, percentOf } from "../src/engine/maths";
import * as q from "../src/engine/query";
import { sampleData } from "../src/engine/sample";
import { Data, emptyData } from "../src/engine/types";
import { findMaxes, prime } from "../src/programs/prime";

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
	test("max estimate", () => {
		expect(estimateMax(300, 1)).toBe(300);
		expect(estimateMax(300, 0)).toBe(0);
		expect(estimateMax(270, 5)).toBe(315);
	});
});

describe("rest", () => {
	test("starting early records what you took", () => {
		let d = done(started());
		const id = d.rest?.setId ?? "";
		d = a.endRest(d, T + 41_000);
		expect(d.rest).toBeNull();
		expect(d.sets[id]?.restedSec).toBe(41);
	});
	test("rest keeps going past the timer until you start", () => {
		const d = done(started());
		const id = d.rest?.setId ?? "";
		expect(d.rest?.total).toBe(60);
		expect(a.endRest(d, T + 200_000).sets[id]?.restedSec).toBe(200);
	});
});

test("choices for the day: second lift by name, accessories remembered from last time", () => {
	let d = a.startSession(fresh(), 0, 0, T, { secondary: "Front squat", extras: ["quads"] });
	expect(q.exercisesOf(d, sessionOf(d).id).map((e) => [e.name, e.sets.length])).toEqual([
		["Squat", 6],
		["Front squat", 4],
		["Leg extension", 3],
	]);
	expect(q.usualExtras(d, cycleOf(d), 0)).toEqual([]);
	for (let i = 0; i < 13; i++) d = done(d, T + i);
	d = a.finishSession(d, sessionOf(d).id, T + 20);
	expect(q.usualExtras(d, cycleOf(d), 0)).toEqual(["quads"]);
	expect(q.usualExtras(d, cycleOf(d), 1)).toEqual([]);
});

test("correcting a finished second lift updates the sets after it", () => {
	let d = started();
	d = done(a.skipExercise(d, sessionOf(d).id, 0, T));
	d = a.editSet(d, d.rest?.setId ?? "", { weight: 165, reps: 9 }, T);
	expect(now(d)).toMatchObject({ weight: 165, reps: 9 });
});

test("sample data is a full cycle and half of the next, and is valid", () => {
	const d = sampleData(T);
	expect(Data.parse(d)).toEqual(d);
	expect(Object.keys(d.cycles)).toHaveLength(2);
	expect(Object.keys(d.sessions)).toHaveLength(24);
	expect(q.nextWorkout(d, cycleOf(d))).toEqual({ round: 2, day: 0 });
	expect(Math.max(...Object.values(d.sessions).map((s) => s.endedAt ?? 0))).toBeLessThan(T);
	expect(cycleOf(d).maxes.squat).toBeGreaterThan(315);
});

describe("a workout", () => {
	test("is the main lift and secondary only", () => {
		const d = started();
		expect(q.exercisesOf(d, sessionOf(d).id).map((e) => [e.name, e.sets.length])).toEqual([
			["Squat", 6],
			["Pause squat", 4],
		]);
	});
	test("runs start to finish on Done alone, and records the plan", () => {
		let d = started();
		for (let i = 0; i < 10; i++) d = done(d, T + i);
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
		for (let i = 0; i < 4; i++) d = done(d);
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
			...Array(3).fill("Box squat"),
		]);
	});
});

describe("leaving and coming back", () => {
	const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
	const MIN = 60_000;
	const begun = (t: number) => done(a.startSession(fresh(), 0, 0, t), t + MIN);
	test("a meeting isn't rest, and you come back to the next set", () => {
		const d = begun(at(5, 7));
		const id = d.rest?.setId ?? "";
		expect(a.closeStale(d, at(5, 7) + 5 * MIN)).toBe(d);
		const back = a.closeStale(d, at(5, 8));
		expect(back.rest).toBeNull();
		expect(back.sets[id]?.restedSec).toBeNull();
		expect(now(back).idx).toBe(1);
		// The same when the app stayed open the whole time.
		expect(a.endRest(d, at(5, 8)).sets[id]?.restedSec).toBeNull();
	});
	test("time away doesn't count as training", () => {
		let d = begun(at(5, 7));
		d = done(d, at(5, 7) + 4 * MIN);
		d = done(d, at(5, 9));
		d = done(d, at(5, 9) + 3 * MIN);
		expect(q.trainingMs(sessionOf(d), Object.values(d.sets))).toBe(7 * MIN);
	});
	test("a morning start can be finished at night, then a new day closes it at the last set", () => {
		const d = begun(at(5, 6));
		expect(q.activeSession(a.closeStale(d, at(5, 22)))).not.toBeNull();
		const closed = a.closeStale(d, at(6, 6));
		expect(q.activeSession(closed)).toBeNull();
		expect(Object.values(closed.sessions)[0]?.endedAt).toBe(at(5, 6) + MIN);
	});
	test("midnight doesn't cut a late workout short", () => {
		const d = begun(at(5, 23));
		expect(q.activeSession(a.closeStale(d, at(6, 1)))).not.toBeNull();
		expect(q.activeSession(a.closeStale(d, at(6, 2)))).not.toBeNull();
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

describe("RPE", () => {
	const second = (round = 0) => {
		const d = started(round);
		return a.skipExercise(d, sessionOf(d).id, 0, T);
	};
	const rate = (d: Data, change: { weight?: number; reps?: number; rpe?: number | null }) => {
		const id = now(d).id;
		return { d: a.editSet(a.completeSet(d, id, T), id, change, T), id };
	};
	test("is recorded and never changes your weight, now or next time", () => {
		const { d, id } = rate(second(), { weight: 200, reps: 8, rpe: 5 });
		expect(d.sets[id]?.rpe).toBe(5);
		expect(now(d)).toMatchObject({ weight: 200, reps: 8, rpe: null });
		const next = a.startSession(a.finishSession(d, sessionOf(d).id, T), 1, 0, T + 1);
		expect(q.exercisesOf(next, sessionOf(next).id)[1]?.sets[0]).toMatchObject({ weight: 200, reps: 8 });
	});
	test("targets are 7 to 8 for the second lift, 8 to 9 for accessories, and easier in a light week", () => {
		const day = prime.days[0] ?? expect.unreachable();
		expect(q.targetRpe(day.secondary, false)).toEqual([7, 8]);
		expect(q.targetRpe(day.extras[0] ?? expect.unreachable(), false)).toEqual([8, 9]);
		expect(q.targetRpe(day.secondary, true)).toEqual([5, 6]);
	});
	test("fixing an early set doesn't overrule a later one", () => {
		const one = rate(second(), { weight: 200, reps: 8 });
		const two = rate(one.d, { weight: 210 });
		expect(now(a.editSet(two.d, one.id, { weight: 180 }, T)).weight).toBe(210);
	});
	test("a light week is half the sets and 15% lighter, and isn't used to plan the next one", () => {
		const { d } = rate(second(), { weight: 200, reps: 8 });
		let light = a.startSession(a.finishSession(d, sessionOf(d).id, T), 3, 0, T + 1, { extras: ["quads"] });
		expect(q.exercisesOf(light, sessionOf(light).id).map((e) => e.sets.length)).toEqual([6, 2, 2]);
		light = a.skipExercise(light, sessionOf(light).id, 0, T + 1);
		expect(now(light).weight).toBe(170);
		light = a.finishSession(done(light, T + 2), sessionOf(light).id, T + 3);
		const after = a.startSession(light, 0, 0, T + 4);
		expect(q.exercisesOf(after, sessionOf(after).id)[1]?.sets[0]?.weight).toBe(200);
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
		for (let i = 0; i < 5; i++) d = a.skipSet(d, now(d).id, T);
		return done(d, T, { reps });
	};
	test("any strong rep-out raises the max, and says which set", () => {
		const d = amrap(8);
		expect(q.suggestMaxes(d, cycleOf(d)).bench).toEqual({ current: 225, suggested: 225, from: null });
		expect(q.suggestMaxes(d, cycleOf(d)).squat).toMatchObject({
			current: 315,
			suggested: 330, // 342 estimated, held to 5%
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
	test("the heaviest all-out set decides a raise", () => {
		let d = amrap(8);
		d = a.startSession(a.finishSession(d, sessionOf(d).id, T), 2, 0, T);
		for (let i = 0; i < 5; i++) d = a.skipSet(d, now(d).id, T);
		d = done(d, T, { reps: 1 }); // 95% for one: the max stands, whatever lighter sets suggest
		expect(q.suggestMaxes(d, cycleOf(d)).squat.suggested).toBe(315);
	});
	test("switching units swaps the bar", () => {
		const d = a.startCycle(fresh(), prime, "kg", { squat: 140, bench: 100, deadlift: 180, press: 60 }, T);
		expect(d.settings).toMatchObject({ unit: "kg", bar: 20 });
		expect(Object.values(d.cycles).filter((c) => c.endedAt === null)).toHaveLength(1);
	});
});

test("rounds are described in plain words", () => {
	expect(prime.rounds.map((r) => q.roundGoal(r.sets).short)).toEqual(["5 reps", "3 reps", "1 rep", "Light"]);
});

describe("finding your maxes", () => {
	const ramping = () => a.startSession(a.startCycle(emptyData(), findMaxes, "lb", MAXES, T), 0, 0, T);
	const ramp = (d: Data) => q.exercisesOf(d, sessionOf(d).id)[0]?.sets ?? [];
	const lift = (d: Data, change: { weight?: number; reps?: number; rpe?: number }) => {
		const { id } = now(d);
		return a.editSet(a.completeSet(d, id, T), id, change, T);
	};
	const topped = (d: Data) => a.finishRamp(d, sessionOf(d).id, T);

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
		d = done(a.editSet(d, now(d).id, { weight: 150 }, T));
		expect(ramp(d)[1]).toMatchObject({ weight: 150, status: "done" });
	});
	test("stopping leaves no skipped set, and undo brings the offer back", () => {
		const before = lift(done(ramping()), { weight: 185, reps: 3, rpe: 8 });
		const after = topped(before);
		expect(ramp(after).map((s) => s.status)).toEqual(["done", "done"]);
		expect(now(after).kind).toBe("secondary");
		expect(a.revert(after, before, after)).toEqual(before);
	});
	test("the max counts reps left, and sets today's second lift", () => {
		const d = topped(lift(ramping(), { weight: 185, reps: 3, rpe: 8 }));
		expect(q.suggestMaxes(d, cycleOf(d)).squat).toMatchObject({ suggested: 215, from: { weight: 185 } }); // 185 x (1 + 5/30)
		expect(now(d).weight).toBeLessThan(now(topped(done(ramping(), T, { weight: 400 }))).weight);
	});
	test("a true single is taken at face value, and a missed rep doesn't count", () => {
		let d = lift(ramping(), { weight: 225, reps: 1, rpe: 10 });
		d = topped(lift(d, { weight: 235, reps: 0 }));
		expect(q.suggestMaxes(d, cycleOf(d)).squat.suggested).toBe(225);
	});
	test("lifts you didn't test keep the guess", () => {
		const d = topped(lift(ramping(), { weight: 185, reps: 3, rpe: 8 }));
		expect(q.suggestMaxes(d, cycleOf(d)).bench).toEqual({ current: 225, suggested: 225, from: null });
	});
	test("four workouts, then the real cycle is built on the result", () => {
		let d = a.startCycle(emptyData(), findMaxes, "lb", MAXES, T);
		for (let day = 0; day < 4; day++) {
			d = topped(lift(a.startSession(d, 0, day, T), { weight: 135, reps: 3, rpe: 9 }));
			d = a.finishSession(d, sessionOf(d).id, T);
		}
		expect(Data.parse(d)).toEqual(d);
		expect(q.nextWorkout(d, cycleOf(d))).toBeNull();
		const found = q.suggestMaxes(d, cycleOf(d));
		expect(found.press.suggested).toBe(155);
	});
});
