import { describe, expect, test } from "bun:test";
import { buildSession } from "../../src/engine/build-session";
import { startCycle } from "../../src/engine/start-finish";
import { emptyData } from "../../src/engine/types";
import { convertWeight, estimateMax, percentOf } from "../../src/engine/weights";
import { prime } from "../../src/programs/prime";
import { cycleOf, fresh, MAXES, T } from "./training";

describe("weights", () => {
	test("every PRIME round, from a 315 squat, matches hand-worked numbers", () => {
		const weights = [0, 1, 2, 3].map((r) =>
			buildSession(fresh(), cycleOf(fresh()), r, 0, T)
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

test("switching between pounds and kilos lands on a weight you can load", () => {
	expect(convertWeight(225, "lb", "kg")).toBe(102.5);
	expect(convertWeight(100, "kg", "lb")).toBe(220);
	expect(convertWeight(102, "lb", "lb")).toBe(102);
});

test("a light warm-up is never less than the bar", () => {
	const d = startCycle(emptyData(), prime, "lb", { ...MAXES, press: 65 }, T);
	expect(buildSession(d, cycleOf(d), 0, 3, T).sets[0]?.weight).toBe(45);
});
