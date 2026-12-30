import { describe, expect, test } from "bun:test";
import { addExtra, swapExercise } from "../../src/engine/build-session";
import { currentSet, focusExercise, sessionExercises } from "../../src/engine/session";
import { completeSet, editSet, markSet, skipExercise, skipRemaining, skipSet } from "../../src/engine/sets";
import { finishSession } from "../../src/engine/start-finish";
import { done, now, sessionOf, started, T } from "./training";

describe("a workout", () => {
	test("is the main lift and secondary only", () => {
		const d = started();
		expect(sessionExercises(d, sessionOf(d).id).map((e) => [e.name, e.sets.length])).toEqual([
			["Squat", 6],
			["Pause squat", 4],
		]);
	});
	test("runs start to finish on Done alone, and records the plan", () => {
		let d = started();
		for (let i = 0; i < 10; i++) d = done(d, T + i);
		expect(currentSet(d, sessionOf(d))).toBeNull();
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
		const once = completeSet(d, id, T);
		expect(completeSet(once, id, T + 5)).toBe(once);
	});
	test("a changed secondary weight fills the remaining sets; the main lift's plan stays", () => {
		let d = started();
		d = done(d, T, { weight: 150 });
		expect(now(d).weight).toBe(175);
		d = skipExercise(d, sessionOf(d).id, 0, T);
		d = done(d, T, { weight: 155, reps: 8 });
		expect(now(d)).toMatchObject({ exercise: "Pause squat", weight: 155, reps: 8, planWeight: 190 });
	});
	test("skipping moves on and is recorded as skipped", () => {
		let d = started();
		d = skipSet(d, now(d).id, T);
		expect(now(d).idx).toBe(1);
		d = skipExercise(d, sessionOf(d).id, 0, T);
		expect(now(d).exercise).toBe("Pause squat");
		expect(Object.values(d.sets).filter((s) => s.status === "skipped")).toHaveLength(6);
	});
	test("you can switch between exercises without losing sets", () => {
		let d = done(started());
		d = focusExercise(d, sessionOf(d).id, 1, T);
		for (let i = 0; i < 4; i++) d = done(d);
		expect(now(d)).toMatchObject({ exercise: "Squat", idx: 1 });
	});
	test("extras are added on request, three sets at a time", () => {
		let d = done(started());
		d = skipRemaining(d, sessionOf(d).id, T);
		d = addExtra(d, sessionOf(d).id, "quads", T);
		expect(now(d)).toMatchObject({ exercise: "Leg extension", kind: "extra", weight: 80, reps: 10 });
		expect(sessionExercises(d, sessionOf(d).id).at(-1)?.sets).toHaveLength(3);
	});
	test("a workout with nothing done leaves no trace", () => {
		const d = started();
		const ended = finishSession(d, sessionOf(d).id, T);
		expect([ended.sessions, ended.sets]).toEqual([{}, {}]);
	});
	test("swapping keeps finished sets under the old name", () => {
		let d = started();
		d = focusExercise(d, sessionOf(d).id, 1, T);
		d = swapExercise(done(d), sessionOf(d).id, 1, "Box squat", T);
		expect(sessionExercises(d, sessionOf(d).id)[1]?.sets.map((s) => s.exercise)).toEqual([
			"Pause squat",
			...Array(3).fill("Box squat"),
		]);
	});
});

test("correcting a finished second lift updates the sets after it", () => {
	let d = started();
	d = done(skipExercise(d, sessionOf(d).id, 0, T));
	d = editSet(d, d.rest?.setId ?? "", { weight: 165, reps: 9 }, T);
	expect(now(d)).toMatchObject({ weight: 165, reps: 9 });
});

describe("correcting the record", () => {
	test("a set marked done by mistake is skipped and has no time, and can be put back", () => {
		const d = done(started(), T + 10);
		const id = d.rest?.setId ?? "";
		const fixed = markSet(d, id, "skipped", T + 20);
		expect(fixed.sets[id]).toMatchObject({ status: "skipped", doneAt: null });
		expect(markSet(fixed, id, "done", T + 30).sets[id]).toMatchObject({ status: "done", doneAt: T + 30 });
	});
	test("a set you add to an old workout is dated when that workout ended", () => {
		let d = done(started());
		const skipped = now(d).id;
		d = finishSession(d, sessionOf(d).id, T + 100);
		expect(markSet(d, skipped, "done", T + 9_000_000).sets[skipped]?.doneAt).toBe(T + 100);
	});
	test("the main lift's plan is kept beside what you did", () => {
		const d = done(started(), T, { weight: 100, reps: 8 });
		expect(d.sets[d.rest?.setId ?? ""]).toMatchObject({ weight: 100, reps: 8, planWeight: 140, planReps: 10 });
	});
});
