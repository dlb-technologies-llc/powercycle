import { expect, test } from "bun:test";
import { hideCardio, metersWalked, saveCardio, shownCardio } from "../../src/engine/cardio";
import { emptyData } from "../../src/engine/types";
import { addPoints, finishWalk, startWalk } from "../../src/engine/walk";

const T = 1_800_000_000_000;
/** Straight north at 1.4 m/s, one point every 2 seconds. */
const walkFor = (sec: number) =>
	Array.from({ length: sec / 2 + 1 }, (_, i) => ({
		lat: 40.78 + (i * 2.8) / 111_195,
		lon: -73.96,
		at: T + i * 2000,
		accuracy: 5,
		speed: 1.4,
	}));

test("Peloton walks count toward miles, once, and removed ones stay removed", () => {
	const entry = (id: string, start: number, min: number, meters: number | null, kind: "walk" | "ride" = "walk") => ({
		id,
		kind,
		title: "",
		startedAt: T + start * 1000,
		endedAt: T + (start + min * 60) * 1000,
		meters,
		calories: null,
		heartRate: null,
		updatedAt: T,
	});
	let d = finishWalk(addPoints(startWalk(emptyData(), T), walkFor(1200)), T + 1_200_000);
	const own = Object.values(d.walks)[0]?.meters ?? 0;
	const found = [
		entry("same walk", 30, 19, 1700),
		entry("other walk", 90_000, 30, 2000),
		entry("no distance", 180_000, 30, null),
		entry("ride", 0, 20, 9000, "ride"),
	];
	d = saveCardio(d, found);
	expect(shownCardio(d).map((x) => x.id)).toEqual(["other walk", "no distance", "ride"]);
	expect(metersWalked(d, T)).toBeCloseTo(own + 2000, 5);
	expect(saveCardio(d, found)).toBe(d);
	d = saveCardio(hideCardio(d, "other walk", T), found);
	expect(metersWalked(d, T)).toBeCloseTo(own, 5);
});

test("a run on both is counted here, and a ride at the same time as a walk is kept", () => {
	const d = finishWalk(addPoints(startWalk(emptyData(), T), walkFor(1200)), T + 1_200_000);
	const during = {
		title: "",
		startedAt: T,
		endedAt: T + 1_200_000,
		meters: 1700,
		calories: null,
		heartRate: null,
		updatedAt: T,
	};
	const both = saveCardio(d, [
		{ ...during, id: "run", kind: "run" },
		{ ...during, id: "row", kind: "row" },
	]);
	expect(shownCardio(both).map((x) => x.id)).toEqual(["row"]);
});

test("a number Peloton no longer shares keeps its value, and nothing new means nothing saved", () => {
	const ride = {
		id: "ride",
		kind: "ride" as const,
		title: "",
		startedAt: T,
		endedAt: T + 1_200_000,
		meters: 9000,
		calories: 210,
		heartRate: 140,
		updatedAt: T,
	};
	const d = saveCardio(emptyData(), [ride]);
	expect(saveCardio(d, [{ ...ride, meters: null, heartRate: null, updatedAt: T + 1 }])).toBe(d);
	// Storage hands fields back in its own order.
	const reloaded = { ...d, cardio: { ride: { hidden: false, ...ride } } };
	expect(saveCardio(reloaded, [{ ...ride, updatedAt: T + 1 }])).toBe(reloaded);
	expect(saveCardio(d, [{ ...ride, calories: 215 }]).cardio.ride?.calories).toBe(215);
});
