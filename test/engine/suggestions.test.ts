import { describe, expect, test } from "bun:test";
import { swapExercise } from "../../src/engine/build-session";
import { targetRpe } from "../../src/engine/cycle";
import { sessionExercises } from "../../src/engine/session";
import { completeSet, editSet, skipExercise } from "../../src/engine/sets";
import { finishSession, startCycle, startSession } from "../../src/engine/start-finish";
import { preferredExercise, suggestSet, usualExtras } from "../../src/engine/suggestions";
import type { Data } from "../../src/engine/types";
import { prime } from "../../src/programs/prime";
import { cycleOf, done, fresh, now, sessionOf, started, T } from "./training";

describe("autofill", () => {
	const secondary = (sets: [number, number][]) => {
		let d = started();
		d = skipExercise(d, sessionOf(d).id, 0, T);
		for (const [weight, reps] of sets) d = done(d, T, { weight, reps });
		return startSession(finishSession(d, sessionOf(d).id, T), 1, 0, T + 1);
	};
	const next = (d: Data) => sessionExercises(d, sessionOf(d).id)[1]?.sets[0];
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
		d = swapExercise(d, sessionOf(d).id, 1, "Box squat", T);
		d = done(skipExercise(d, sessionOf(d).id, 0, T));
		d = startSession(finishSession(d, sessionOf(d).id, T), 1, 0, T + 1);
		expect(next(d)?.exercise).toBe("Box squat");
	});
});

test("choices for the day: second lift by name, accessories remembered from last time", () => {
	let d = startSession(fresh(), 0, 0, T, { secondary: "Front squat", extras: ["quads"] });
	expect(sessionExercises(d, sessionOf(d).id).map((e) => [e.name, e.sets.length])).toEqual([
		["Squat", 6],
		["Front squat", 4],
		["Leg extension", 3],
	]);
	expect(usualExtras(d, cycleOf(d), 0)).toEqual([]);
	for (let i = 0; i < 13; i++) d = done(d, T + i);
	d = finishSession(d, sessionOf(d).id, T + 20);
	expect(usualExtras(d, cycleOf(d), 0)).toEqual(["quads"]);
	expect(usualExtras(d, cycleOf(d), 1)).toEqual([]);
});

describe("RPE", () => {
	const second = (round = 0) => {
		const d = started(round);
		return skipExercise(d, sessionOf(d).id, 0, T);
	};
	const rate = (d: Data, change: { weight?: number; reps?: number; rpe?: number | null }) => {
		const id = now(d).id;
		return { d: editSet(completeSet(d, id, T), id, change, T), id };
	};
	test("is recorded and never changes your weight, now or next time", () => {
		const { d, id } = rate(second(), { weight: 200, reps: 8, rpe: 5 });
		expect(d.sets[id]?.rpe).toBe(5);
		expect(now(d)).toMatchObject({ weight: 200, reps: 8, rpe: null });
		const next = startSession(finishSession(d, sessionOf(d).id, T), 1, 0, T + 1);
		expect(sessionExercises(next, sessionOf(next).id)[1]?.sets[0]).toMatchObject({ weight: 200, reps: 8 });
	});
	test("targets are 7 to 8 for the second lift, 8 to 9 for accessories, and easier in a light week", () => {
		const day = prime.days[0] ?? expect.unreachable();
		expect(targetRpe(day.secondary, false)).toEqual([7, 8]);
		expect(targetRpe(day.extras[0] ?? expect.unreachable(), false)).toEqual([8, 9]);
		expect(targetRpe(day.secondary, true)).toEqual([5, 6]);
	});
	test("fixing an early set doesn't overrule a later one", () => {
		const one = rate(second(), { weight: 200, reps: 8 });
		const two = rate(one.d, { weight: 210 });
		expect(now(editSet(two.d, one.id, { weight: 180 }, T)).weight).toBe(210);
	});
	test("a light week is half the sets and 15% lighter, and isn't used to plan the next one", () => {
		const { d } = rate(second(), { weight: 200, reps: 8 });
		let light = startSession(finishSession(d, sessionOf(d).id, T), 3, 0, T + 1, { extras: ["quads"] });
		expect(sessionExercises(light, sessionOf(light).id).map((e) => e.sets.length)).toEqual([6, 2, 2]);
		light = skipExercise(light, sessionOf(light).id, 0, T + 1);
		expect(now(light).weight).toBe(170);
		light = finishSession(done(light, T + 2), sessionOf(light).id, T + 3);
		const after = startSession(light, 0, 0, T + 4);
		expect(sessionExercises(after, sessionOf(after).id)[1]?.sets[0]?.weight).toBe(200);
	});
});

test("last time's weight is converted when you change units", () => {
	let d = started();
	d = done(skipExercise(d, sessionOf(d).id, 0, T), T, { weight: 225, reps: 8 });
	d = startCycle(d, prime, "kg", { squat: 140, bench: 100, deadlift: 180, press: 60 }, T + 1);
	const slot = prime.days[0]?.secondary ?? expect.unreachable();
	expect(suggestSet(d, cycleOf(d), "squat", slot, "Pause squat")).toMatchObject({
		weight: 102.5,
		reps: 8,
		why: "last",
	});
});

test("an exercise you've never done starts from its own share of your max", () => {
	const d = fresh();
	const legs = prime.days[0]?.extras[0] ?? expect.unreachable();
	expect(preferredExercise(d, legs)).toBe("Leg press");
	expect(suggestSet(d, cycleOf(d), "squat", legs, "Leg press")).toMatchObject({
		weight: 140,
		why: "guess",
		last: null,
	});
	expect(suggestSet(d, cycleOf(d), "squat", legs, "Lunge")).toMatchObject({ weight: 65, why: "guess" });
});
