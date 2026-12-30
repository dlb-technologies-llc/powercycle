import { describe, expect, test } from "bun:test";
import { endRest } from "../../src/engine/rest";
import { skipExercise } from "../../src/engine/sets";
import { finishSession, startCycle, startSession } from "../../src/engine/start-finish";
import { estimateMinutes, minutesLeft } from "../../src/engine/time-estimate";
import { type Data, emptyData } from "../../src/engine/types";
import { findMaxes } from "../../src/programs/prime";
import { done, fresh, MAXES, sessionOf, started, T } from "./training";

const MIN = 60_000;
/** Does a whole workout, taking this long from one set to the next. */
const train = (d: Data, gaps: (i: number) => number) => {
	let next = d;
	let at = T + Object.keys(d.sessions).length * 1000 * MIN;
	for (let i = 0; i < 10; i++) {
		next = done(next, at);
		at += gaps(i);
	}
	return finishSession(next, sessionOf(next).id, at);
};
const left = (d: Data) => minutesLeft(d, sessionOf(d).id);

describe("time left", () => {
	test("goes by the planned rests until there's enough history", () => {
		// 45 s for each of 10 sets, with rests of 3 x 1, 3 x 3 and 3 x 2 minutes between them: 25.5 minutes.
		expect(left(started())).toBe(25);
	});
	test("shrinks as you go, and says nothing when only one set is left", () => {
		let d = started();
		d = skipExercise(d, sessionOf(d).id, 1, T);
		expect(left(d)).toBe(15);
		for (let i = 0; i < 5; i++) d = done(d, T + i * MIN);
		expect(left(d)).toBe(5); // still a full rest to go
		expect(left(endRest(d, T + 8 * MIN))).toBe(0);
	});
	test("follows your own pace once you've shown one", () => {
		const slow = started(
			0,
			1,
			train(started(), () => 6 * MIN),
		);
		// One workout has only three gaps of each kind, which isn't enough to go by.
		expect(left(slow)).toBe(25);
		const settled = started(
			0,
			2,
			train(slow, () => 6 * MIN),
		);
		expect(left(settled)).toBe(55); // 9 gaps of 6 minutes and one set
	});
	test("ignores time away, sets logged after the fact, and the odd long chat", () => {
		const usual = [2, 2, 2, 4, 4, 4, 3, 3, 3, 3];
		const at = (day: number, d: Data, odd: Record<number, number>) =>
			train(started(0, day, d), (i) => (odd[i] ?? usual[i] ?? 0) * MIN);
		const steady = at(1, at(0, fresh(), {}), {});
		const uneven = at(1, at(0, fresh(), { 1: 45, 4: 0.01, 7: 15 }), {});
		expect(left(started(0, 2, uneven))).toBe(left(started(0, 2, steady)));
	});
	test("says nothing while finding a max", () => {
		const d = startSession(startCycle(emptyData(), findMaxes, "lb", MAXES, T), 0, 0, T);
		expect(left(d)).toBeNull();
	});
	test("no sets take no time", () => {
		expect(estimateMinutes(fresh(), [])).toBe(0);
	});
});
