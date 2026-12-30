import { expect, test } from "bun:test";
import { nextWorkout } from "../../src/engine/cycle";
import { maxHistory } from "../../src/engine/progress";
import { sampleData } from "../../src/engine/sample";
import { Data } from "../../src/engine/types";
import { cycleOf, T } from "./training";

test("sample data is three full cycles and half of the next, and is valid", () => {
	const d = sampleData(T);
	expect(Data.parse(d)).toEqual(d);
	expect(Object.keys(d.cycles)).toHaveLength(4);
	expect(Object.keys(d.sessions)).toHaveLength(56);
	expect(nextWorkout(d, cycleOf(d))).toEqual({ round: 2, day: 0 });
	expect(Math.max(...Object.values(d.sessions).map((s) => s.endedAt ?? 0))).toBeLessThan(T);
	expect(cycleOf(d).maxes.squat).toBeGreaterThan(285);
	for (const points of Object.values(maxHistory(d))) expect(points.length).toBeGreaterThan(6);
});
