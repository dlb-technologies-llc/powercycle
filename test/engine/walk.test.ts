import { expect, test } from "bun:test";
import { extendRoute, type LatLon, routeLines, startRouteLine } from "../../src/engine/route";
import { emptyData } from "../../src/engine/types";
import {
	activeWalk,
	addPoints,
	closeStaleWalk,
	finishWalk,
	pauseWalk,
	reopenWalk,
	resumeWalk,
	startWalk,
} from "../../src/engine/walk";
import type { GpsPoint } from "../../src/engine/walk-points";
import { formatDistance, formatDuration, splitTimes, walkMs, walkPace } from "../../src/engine/walk-stats";

const T = 1_800_000_000_000;
const NORTH = 1 / 111_195; // degrees of latitude in a meter
const at = (meters: number, sec: number, more: Partial<GpsPoint> = {}): GpsPoint => ({
	lat: 40.78 + meters * NORTH,
	lon: -73.96,
	at: T + sec * 1000,
	accuracy: 5,
	speed: 1.4,
	...more,
});
const only = (d: ReturnType<typeof emptyData>) => Object.values(d.walks)[0] ?? expect.unreachable();
/** Walks straight at 1.4 m/s, one point every 2 seconds. */
const walk = (sec: number) => Array.from({ length: sec / 2 + 1 }, (_, i) => at(i * 2.8, i * 2));
const begun = () => startWalk(emptyData(), T);

test("a steady walk has the right distance, time, pace and splits", () => {
	const d = finishWalk(addPoints(begun(), walk(2400)), T + 2_400_000);
	const x = only(d);
	expect(x.meters).toBeGreaterThan(3340);
	expect(x.meters).toBeLessThan(3362);
	expect(walkMs(x, 0)).toBe(2_400_000);
	expect(formatDistance(x)).toBe("2.09");
	expect(formatDuration(walkPace(x) ?? 0)).toStartWith("19:0");
	expect(splitTimes(x).map((ms) => Math.round(ms / 10_000))).toEqual([115, 115]);
});

test("standing still adds nothing, however much GPS wanders", () => {
	let seed = 3;
	const wobble = () => {
		seed = (seed * 16807) % 2147483647;
		return (seed / 2147483647 - 0.5) * 16;
	};
	const still = Array.from({ length: 300 }, (_, i) =>
		at(wobble(), i * 2, { lon: -73.96 + wobble() * NORTH, accuracy: 12, speed: 0 }),
	);
	expect(only(addPoints(begun(), still)).meters).toBe(0);
});

test("jumps, poor fixes and late or repeated points are ignored", () => {
	const good = addPoints(begun(), walk(60));
	expect(addPoints(good, [at(900, 62)])).toBe(good);
	expect(addPoints(good, [at(120, 80, { accuracy: 80 })])).toBe(good);
	expect(addPoints(good, [at(20, 10)])).toBe(good);
	// It picks up again afterwards.
	expect(only(addPoints(good, [at(900, 62), at(98, 70)])).meters).toBeCloseTo(98, 0);
});

test("standing around doesn't slow your pace", () => {
	const x = only(addPoints(begun(), [...walk(600), at(850, 1200)]));
	expect(x.movingMs).toBeLessThan(630_000);
});

test("a pause leaves out its time and wherever you went", () => {
	let d = pauseWalk(addPoints(begun(), walk(100)), T + 100_000);
	expect(addPoints(d, [at(300, 200)])).toBe(d);
	d = resumeWalk(d, T + 700_000);
	d = addPoints(d, [at(1000, 700), at(1014, 710), at(1028, 720)]);
	const x = only(finishWalk(d, T + 720_000));
	// Up to one step is lost at each stop.
	expect(x.meters).toBeGreaterThan(158);
	expect(x.meters).toBeLessThanOrEqual(168.1);
	expect(walkMs(x, 0)).toBe(120_000);
	expect(routeLines(x.route).map((l) => l.length)).toHaveLength(2);
});

test("the route comes back where it was", () => {
	const lines = routeLines(only(addPoints(begun(), walk(600))).route);
	const [first, last] = [lines[0]?.[0], lines[0]?.at(-1)];
	expect(first).toEqual([40.78, -73.96]);
	expect(last?.[0]).toBeCloseTo(40.78 + 840 * NORTH, 4);
});

test("a walk that went nowhere isn't kept, and a forgotten one ends where you stopped", () => {
	expect(finishWalk(begun(), T + 60_000).walks).toEqual({});
	const d = addPoints(begun(), walk(600));
	expect(closeStaleWalk(d, T + 1_500_000)).toBe(d);
	const end = only(closeStaleWalk(d, T + 5 * 3_600_000)).endedAt ?? 0;
	expect(end).toBeGreaterThan(T + 590_000);
	expect(end).toBeLessThanOrEqual(T + 600_000);
});

// 20 minutes out, then home. Steps around the house are real, but they aren't the walk.
const MILE = walk(1200);
const home = (sec: number, meters = 0, more = {}) => at(1680 + meters, 1200 + sec, more);
const whole = () => only(addPoints(begun(), MILE));
const potter = (sec: number) =>
	Array.from({ length: sec / 20 }, (_, i) => home((i + 1) * 20, i % 15 === 14 ? 12 : 0, { speed: 0.6 }));

test("forget to finish and it ends itself where you stopped", () => {
	const d = addPoints(begun(), [...MILE, ...potter(3 * 3600)]);
	expect(activeWalk(d)).toBeUndefined();
	const x = only(d);
	expect(Math.abs(x.meters - whole().meters)).toBeLessThan(15);
	expect(walkMs(x, 0)).toBeGreaterThan(1_190_000);
	expect(walkMs(x, 0)).toBeLessThan(1_230_000);
	expect(splitTimes(x)).toEqual(splitTimes(whole()));
	expect(routeLines(x.route)[0]?.at(-1)?.[0]).toBeCloseTo(40.78 + x.meters * NORTH, 4);
	// One point at a time, the way the phone sends them, gives the same walk.
	const live = [...MILE, ...potter(3600)].reduce((y, p) => addPoints(y, [p]), begun());
	expect(only(live)).toMatchObject({ meters: x.meters, endedAt: x.endedAt });
});

test("finishing late by hand leaves off the standing around, and a quick finish doesn't", () => {
	const d = addPoints(begun(), [...MILE, ...potter(1200)]);
	expect(walkMs(only(finishWalk(d, T + 2_400_000)), 0)).toBeLessThan(1_230_000);
	const soon = addPoints(begun(), MILE);
	expect(walkMs(only(finishWalk(soon, T + 1_260_000)), 0)).toBe(1_260_000);
});

test("a long stop on the way doesn't end it, and neither do laps of a small park", () => {
	const stop = potter(25 * 60);
	const on = Array.from({ length: 300 }, (_, i) => home(1500 + i * 2, i * 2.8));
	const d = addPoints(begun(), [...MILE, ...stop, ...on]);
	expect(activeWalk(d)).toBeDefined();
	expect(only(d).meters).toBeGreaterThan(2480);
	const laps = Array.from({ length: 3600 }, (_, i) =>
		at(30 * Math.sin((i * 2.8) / 30), i * 2, { lon: -73.96 + (30 * Math.cos((i * 2.8) / 30) * NORTH) / 0.757 }),
	);
	const round = addPoints(begun(), laps);
	expect(activeWalk(round)).toBeDefined();
	expect(only(round).meters).toBeGreaterThan(9000);
});

test("a trip to the mailbox doesn't keep a forgotten walk going", () => {
	const quiet = (from: number, sec: number) => Array.from({ length: sec / 20 }, (_, i) => home(from + i * 20));
	const mailbox = Array.from({ length: 100 }, (_, i) => home(1000 + i * 2, i < 50 ? i * 2.8 : (100 - i) * 2.8));
	const d = addPoints(begun(), [...MILE, ...quiet(20, 960), ...mailbox, ...quiet(1220, 1500)]);
	expect(activeWalk(d)).toBeUndefined();
	expect(only(d).endedAt).toBeLessThan(T + 2_430_000);
});

test("standing around before you set off is left off, and a stop to chat isn't", () => {
	const wait = Array.from({ length: 30 }, (_, i) => at(i % 10 === 9 ? 10 : 0, i * 20, { speed: 0.6 }));
	const later = (from: number, start: number, sec: number) =>
		Array.from({ length: sec / 2 }, (_, i) => at(from + i * 2.8, start + i * 2));
	const chat = Array.from({ length: 30 }, (_, i) => at(840, 1200 + i * 20, { speed: 0 }));
	const d = addPoints(begun(), [...wait, ...later(0, 600, 600), ...chat, ...later(840, 1800, 600)]);
	const x = only(finishWalk(d, T + 2_400_000));
	expect(x.startedAt).toBeGreaterThan(T + 540_000);
	expect(x.startedAt).toBeLessThan(T + 620_000);
	// 10 minutes out, 10 of chat, 10 back.
	expect(walkMs(x, 0)).toBeGreaterThan(1_780_000);
	expect(Math.abs(x.meters - 1680)).toBeLessThan(25);
	expect(routeLines(x.route)[0]?.at(-1)?.[0]).toBeCloseTo(40.78 + 1680 * NORTH, 3);
});

test("a very slow walk is kept whole, and pottering about with it on isn't a walk", () => {
	const slow = Array.from({ length: 200 }, (_, i) => at(i * 7, i * 20, { speed: 0.35 }));
	const x = only(finishWalk(addPoints(begun(), slow), T + 4_000_000));
	expect(x.meters).toBeGreaterThan(1300);
	expect(walkMs(x, 0)).toBe(4_000_000);
	const forgot = closeStaleWalk(addPoints(begun(), slow), T + 8_000_000);
	expect(only(forgot).meters).toBe(x.meters);
	expect(walkMs(only(forgot), 0)).toBeLessThan(4_000_000);
	const about = Array.from({ length: 200 }, (_, i) => at(i % 15 === 14 ? 12 : 0, i * 20, { speed: 0.6 }));
	expect(addPoints(begun(), about).walks).toEqual({});
});

test("driving off ends the walk where you got in, and the drive never counts", () => {
	const drive = Array.from({ length: 300 }, (_, i) => home(300 + i * 2, i * 30, { speed: 15 }));
	const parked = Array.from({ length: 600 }, (_, i) => home(900 + i * 10, 9000, { speed: 0 }));
	const d = addPoints(begun(), [...MILE, ...drive, ...parked]);
	expect(activeWalk(d)).toBeUndefined();
	expect(Math.abs(only(d).meters - whole().meters)).toBeLessThan(15);
	expect(walkMs(only(d), 0)).toBeLessThan(1_230_000);
	// Odd fast readings while you stand and chat aren't a car.
	const chat = Array.from({ length: 120 }, (_, i) => home(i * 2 + 2, 0, { speed: i % 8 === 0 ? 12 : 0 }));
	expect(activeWalk(addPoints(begun(), [...MILE, ...chat]))).toBeDefined();
	// One odd reading isn't a car.
	const odd = addPoints(begun(), [...MILE, home(2, 3, { speed: 12 }), home(4, 6), home(8, 14)]);
	expect(only(odd).last?.fast).toBeUndefined();
	expect(activeWalk(odd)).toBeDefined();
});

test("carrying on after finishing by accident leaves the gap out", () => {
	let d = finishWalk(addPoints(begun(), walk(100)), T + 100_000);
	d = reopenWalk(d, only(d).id, T + 160_000);
	expect(activeWalk(d)).toBeDefined();
	const x = only(finishWalk(addPoints(d, [at(150, 160), at(164, 170)]), T + 170_000));
	expect(walkMs(x, 0)).toBe(110_000);
	expect(x.meters).toBeLessThan(160);
});

test("a walk left paused ends where you paused it", () => {
	const HOUR = 3_600_000;
	const d = pauseWalk(addPoints(begun(), walk(600)), T + 600_000);
	expect(closeStaleWalk(d, T + 5 * HOUR)).toBe(d);
	expect(only(closeStaleWalk(d, T + 7 * HOUR)).endedAt).toBe(T + 600_000);
});

test("walks are in miles for pounds and kilometers for kilos", () => {
	const d = emptyData();
	expect(only(startWalk({ ...d, settings: { ...d.settings, unit: "kg" } }, T)).unit).toBe("km");
	expect(only(begun()).unit).toBe("mi");
});

test("routes read back wherever you are, in Google's polyline format", () => {
	const known: LatLon[] = [
		[38.5, -120.2],
		[40.7, -120.95],
		[43.252, -126.453],
	];
	const [first, second, third] = known as [LatLon, LatLon, LatLon];
	const line = extendRoute(extendRoute(startRouteLine("", first), first, second), second, third);
	expect(line).toBe("_p~iF~ps|U_ulLnnqC_mqNvxq`@"); // the example in Google's documentation
	expect(routeLines(startRouteLine(line, first))).toEqual([known, [first]]);
});
