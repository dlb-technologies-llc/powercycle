import { expect, test } from "bun:test";
import { saveCardio } from "../../src/engine/cardio";
import { averageWeekMs, bestSets, maxHistory, trainingWeeks, weekMs } from "../../src/engine/progress";
import { skipSet } from "../../src/engine/sets";
import { finishSession, startCycle, startSession } from "../../src/engine/start-finish";
import { type Data, emptyData, type SetLog } from "../../src/engine/types";
import { addPoints, finishWalk, startWalk } from "../../src/engine/walk";
import { findMaxes, prime } from "../../src/programs/prime";
import { done, fresh, MAXES, now, sessionOf, T } from "./training";

const DAY = 86_400_000;
const MINUTE = 60_000;
/** Does a workout's main lift, with changes to some of its sets, and stops there. */
function lift(d: Data, round: number, at: number, changes: Record<number, Partial<SetLog>> = {}, day = 0, sets = 6) {
	let next = startSession(d, round, day, at);
	for (let i = 0; i < sets; i++) next = done(next, at + (i + 1) * MINUTE, changes[i]);
	return finishSession(next, sessionOf(next).id, at + sets * MINUTE);
}
const squatMaxes = (d: Data) => maxHistory(d).squat.map((point) => point.max);

test("each workout gives one estimate, from its all-out set", () => {
	let d = lift(fresh(), 0, T, { 5: { reps: 7 } }); // 270 x 7
	d = lift(d, 1, T + 7 * DAY, { 5: { reps: 4 } }); // 285 x 4
	const { squat, bench } = maxHistory(d);
	expect(squat.map(({ at, max }) => [at, max])).toEqual([
		[T, 335],
		[T + 7 * DAY, 325],
	]);
	expect(squat[0]?.from).toMatchObject({ weight: 270, reps: 7 });
	expect(bench).toEqual([]);
});

test("planned sets you didn't rate say nothing about your max, and neither do second lifts", () => {
	expect(squatMaxes(lift(fresh(), 0, T, {}, 0, 5))).toEqual([]);
	let d = startSession(fresh(), 0, 0, T);
	for (let i = 0; i < 6; i++) d = skipSet(d, now(d).id, T);
	d = done(d, T, { weight: 400, rpe: 10 });
	expect(squatMaxes(finishSession(d, sessionOf(d).id, T))).toEqual([]);
});

test("a hard set counts with the reps you had left; an easy one doesn't", () => {
	expect(squatMaxes(lift(fresh(), 0, T, { 4: { rpe: 8 } }, 0, 5))).toEqual([335]); // 270 x (5 + 2)
	expect(squatMaxes(lift(fresh(), 0, T, { 4: { rpe: 7 } }, 0, 5))).toEqual([]);
});

test("a light week isn't a test, even when it feels hard", () => {
	expect(squatMaxes(lift(fresh(), 3, T, { 5: { rpe: 9 } }))).toEqual([]);
});

test("more than 10 reps is no estimate, counting the ones you had left", () => {
	expect(squatMaxes(lift(fresh(), 0, T, { 5: { reps: 11 } }))).toEqual([]);
	expect(squatMaxes(lift(fresh(), 0, T, { 5: { reps: 9, rpe: 8 } }))).toEqual([]);
	expect(squatMaxes(lift(fresh(), 0, T, { 5: { reps: 10 } }))).toEqual([360]);
});

test("one planned rep, done and not rated, can raise your max but not lower it", () => {
	const before = lift(fresh(), 0, T, { 5: { reps: 5 } }); // 315
	expect(squatMaxes(lift(before, 2, T + DAY))).toEqual([315]); // 300 x 1
	expect(squatMaxes(lift(before, 2, T + DAY, { 5: { weight: 330 } }))).toEqual([315, 330]);
	expect(squatMaxes(lift(before, 2, T + DAY, { 5: { rpe: 10 } }))).toEqual([315, 300]);
	expect(squatMaxes(lift(fresh(), 2, T))).toEqual([]);
});

test("finding a max counts its top set, once the workout is over", () => {
	let d = startSession(startCycle(emptyData(), findMaxes, "lb", MAXES, T), 0, 0, T);
	d = done(d, T, { weight: 135 });
	d = done(d, T, { weight: 225, reps: 3, rpe: 8 });
	expect(squatMaxes(d)).toEqual([]);
	expect(squatMaxes(finishSession(d, sessionOf(d).id, T))).toEqual([265]);
});

test("after changing units, older estimates are in the new one and best sets stay as recorded", () => {
	let d = lift(fresh(), 0, T, { 5: { reps: 5 } }); // 270 lb x 5, or 122.5 kg
	d = startCycle(d, prime, "kg", { squat: 145, bench: 100, deadlift: 180, press: 60 }, T + DAY);
	d = lift(d, 0, T + 2 * DAY, { 5: { reps: 6 } }); // 122.5 kg x 6
	expect(squatMaxes(d)).toEqual([142.5, 147.5]);
	expect(bestSets(d, "squat").map((s) => [s.weight, s.unit, s.reps])).toEqual([[122.5, "kg", 6]]);
});

test("estimates go back half a year from the latest one", () => {
	const d = lift(fresh(), 0, T);
	expect(squatMaxes(lift(d, 1, T + 150 * DAY))).toHaveLength(2);
	expect(squatMaxes(lift(d, 1, T + 200 * DAY))).toHaveLength(1);
});

test("best sets each have more reps than any heavier one, without the warm-ups", () => {
	let d = lift(fresh(), 0, T, { 5: { reps: 7 } });
	d = lift(d, 1, T + DAY, { 5: { reps: 3 } });
	d = lift(d, 2, T + 2 * DAY, { 5: { reps: 2 } });
	expect(bestSets(d, "squat").map((s) => `${s.weight}x${s.reps}`)).toEqual(["300x2", "285x3", "270x7"]);
	expect(bestSets(d, "bench")).toEqual([]);
});

/** A Wednesday, at noon where the test runs. */
const WEDNESDAY = new Date(2027, 2, 17, 12).getTime();
const ride = (id: string, at: number, minutes: number, kind: "ride" | "walk" = "ride") => ({
	id,
	kind,
	title: "",
	startedAt: at,
	endedAt: at + minutes * MINUTE,
	meters: null,
	calories: null,
	heartRate: null,
	updatedAt: at,
});

test("weeks run Monday to Sunday, with empty ones inside and none from before you started", () => {
	const monday = new Date(2027, 2, 15).getTime();
	const d = saveCardio(emptyData(), [
		ride("this week", monday, 20),
		ride("just before it", monday - 1, 30),
		ride("three weeks back", new Date(2027, 1, 22, 9).getTime(), 40),
		ride("not yet", WEDNESDAY + DAY, 60),
	]);
	const weeks = trainingWeeks(d, WEDNESDAY, 8);
	expect(weeks.map((week) => weekMs(week) / MINUTE)).toEqual([40, 0, 30, 20]);
	expect(weeks.at(-1)?.start).toBe(monday);
	expect(averageWeekMs(weeks)).toBeCloseTo((70 / 3) * MINUTE, 5);
	expect(trainingWeeks(d, WEDNESDAY, 2)).toHaveLength(2);
	expect(trainingWeeks(emptyData(), WEDNESDAY, 8)).toEqual([]);
	expect(averageWeekMs(weeks.slice(-1))).toBeNull();
});

test("week starts stay at midnight across clock changes", () => {
	const starts = trainingWeeks(saveCardio(emptyData(), [ride("old", WEDNESDAY - 200 * DAY, 20)]), WEDNESDAY, 26);
	expect(starts).toHaveLength(26);
	for (const { start } of starts) expect([new Date(start).getDay(), new Date(start).getHours()]).toEqual([1, 0]);
});

test("a week adds up lifting without the time you were away, walks once, and rides", () => {
	let d = startSession(fresh(), 0, 0, WEDNESDAY - 5 * 60 * MINUTE);
	d = done(d, WEDNESDAY - 290 * MINUTE);
	d = done(d, WEDNESDAY - 100 * MINUTE); // back after three hours
	d = done(d, WEDNESDAY - 90 * MINUTE);
	d = finishSession(d, sessionOf(d).id, WEDNESDAY - 90 * MINUTE);
	const start = WEDNESDAY - 60 * MINUTE;
	const points = Array.from({ length: 601 }, (_, i) => ({
		lat: 40.78 + (i * 2.8) / 111_195,
		lon: -73.96,
		at: start + i * 2000,
		accuracy: 5,
		speed: 1.4,
	}));
	d = finishWalk(addPoints(startWalk(d, start), points), start + 20 * MINUTE);
	d = saveCardio(d, [ride("same walk", start, 19, "walk"), ride("ride", start, 30)]);
	expect(trainingWeeks(d, WEDNESDAY, 8)).toMatchObject([
		{ liftingMs: 20 * MINUTE, walkingMs: 20 * MINUTE, cardioMs: 30 * MINUTE },
	]);
});

test("a workout under way isn't counted yet", () => {
	expect(trainingWeeks(done(startSession(fresh(), 0, 0, WEDNESDAY), WEDNESDAY), WEDNESDAY, 8)).toEqual([]);
});
