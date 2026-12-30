import { describe, expect, test } from "bun:test";
import { activeCycle, lastCycle } from "../../src/engine/cycle";
import { endRest, trainingMs } from "../../src/engine/rest";
import { activeSession } from "../../src/engine/session";
import { skipRemaining } from "../../src/engine/sets";
import { closeStaleSessions, endCycle, startSession } from "../../src/engine/start-finish";
import { emptyData } from "../../src/engine/types";
import { done, fresh, now, sessionOf, started, T } from "./training";

describe("leaving and coming back", () => {
	const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
	const MIN = 60_000;
	const begun = (t: number) => done(startSession(fresh(), 0, 0, t), t + MIN);
	test("a meeting isn't rest, and you come back to the next set", () => {
		const d = begun(at(5, 7));
		const id = d.rest?.setId ?? "";
		expect(closeStaleSessions(d, at(5, 7) + 5 * MIN)).toBe(d);
		const back = closeStaleSessions(d, at(5, 8));
		expect(back.rest).toBeNull();
		expect(back.sets[id]?.restedSec).toBeNull();
		expect(now(back).idx).toBe(1);
		// The same when the app stayed open the whole time.
		expect(endRest(d, at(5, 8)).sets[id]?.restedSec).toBeNull();
	});
	test("time away doesn't count as training", () => {
		let d = begun(at(5, 7));
		d = done(d, at(5, 7) + 4 * MIN);
		d = done(d, at(5, 9));
		d = done(d, at(5, 9) + 3 * MIN);
		expect(trainingMs(sessionOf(d), Object.values(d.sets))).toBe(7 * MIN);
	});
	test("a morning start can be finished at night, then a new day closes it at the last set", () => {
		const d = begun(at(5, 6));
		expect(activeSession(closeStaleSessions(d, at(5, 22)))).not.toBeNull();
		const closed = closeStaleSessions(d, at(6, 6));
		expect(activeSession(closed)).toBeNull();
		expect(Object.values(closed.sessions)[0]?.endedAt).toBe(at(5, 6) + MIN);
	});
	test("midnight doesn't cut a late workout short", () => {
		const d = begun(at(5, 23));
		expect(activeSession(closeStaleSessions(d, at(6, 1)))).not.toBeNull();
		expect(activeSession(closeStaleSessions(d, at(6, 2)))).not.toBeNull();
	});
});

test("with every set done, a workout closes itself after two hours, dated at the last set", () => {
	const HOUR = 3_600_000;
	const begun = done(started());
	const d = skipRemaining(begun, sessionOf(begun).id, T);
	expect(closeStaleSessions(d, T + HOUR)).toBe(d);
	const closed = closeStaleSessions(d, T + 3 * HOUR);
	expect(activeSession(closed)).toBeNull();
	expect(Object.values(closed.sessions)[0]?.endedAt).toBe(T);
});

test("a new day clears away a workout you opened and never began", () => {
	expect(closeStaleSessions(started(), T + 48 * 3_600_000)).toMatchObject({ sessions: {}, sets: {} });
});

test("only one workout at a time, and none without a cycle", () => {
	const d = started();
	expect(startSession(d, 0, 1, T)).toBe(d);
	expect(startSession(emptyData(), 0, 0, T)).toEqual(emptyData());
});

test("ending a cycle finishes the workout under way, and records the rest of it as skipped", () => {
	const d = endCycle(done(started()), T + 5);
	expect(activeCycle(d)).toBeNull();
	expect(activeSession(d)).toBeNull();
	expect(lastCycle(d)?.endedAt).toBe(T + 5);
	expect(Object.values(d.sets).map((s) => s.status)).toEqual(["done", ...Array(9).fill("skipped")]);
});
