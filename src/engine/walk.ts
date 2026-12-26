import { newId } from "./actions";
import type { Data, Unit, Walk } from "./types";

// Walks, measured from GPS. Points come in roughly every couple of seconds and are never exact,
// so a point only counts once it's clearly somewhere new.

export interface Point {
	lat: number;
	lon: number;
	at: number;
	/** How far off it might be, in meters. */
	accuracy: number | null;
	/** Meters a second, when the phone knows it. */
	speed: number | null;
}
export type Spot = [lat: number, lon: number];

const WORST_ACCURACY = 30;
/** Meters you must have moved before it counts. */
const STEP = 6;
/** Faster than this isn't on foot: a GPS jump, or a car. */
const TOP_SPEED = 7;
/** Slower than this counts as standing still. */
const SLOW = 0.5;
const HOUR = 3_600_000;

export const activeWalk = (d: Data) => Object.values(d.walks).find((w) => w.endedAt === null);
export const metersIn = (unit: Walk["unit"]) => (unit === "mi" ? 1609.344 : 1000);
export const walkUnit = (unit: Unit): Walk["unit"] => (unit === "lb" ? "mi" : "km");

const rad = (deg: number) => (deg * Math.PI) / 180;
export function metersBetween([lat1, lon1]: Spot, [lat2, lon2]: Spot) {
	const h =
		Math.sin(rad(lat2 - lat1) / 2) ** 2 +
		Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
	return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Routes are kept as text in Google's polyline format, about 5 characters a point. Each point is stored
// as the change from the one before, so adding one never rewrites the rest. A space starts a new line after a pause.
const round5 = (n: number) => Math.round(n * 1e5);
const chunk = (n: number) => {
	let v = n < 0 ? ~(n << 1) : n << 1;
	let out = "";
	while (v >= 0x20) {
		out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
		v >>= 5;
	}
	return out + String.fromCharCode(v + 63);
};
const encode = ([lat, lon]: Spot, from: Spot) =>
	chunk(round5(lat) - round5(from[0])) + chunk(round5(lon) - round5(from[1]));
/** The walked lines, one for each stretch between pauses. */
export const routeLines = (route: string): Spot[][] =>
	route
		.split(" ")
		.filter(Boolean)
		.map((line) => {
			const spots: Spot[] = [];
			const at = [0, 0];
			let i = 0;
			while (i < line.length) {
				for (const axis of [0, 1]) {
					let shift = 0;
					let v = 0;
					let b: number;
					do {
						b = line.charCodeAt(i++) - 63;
						v |= (b & 0x1f) << shift;
						shift += 5;
					} while (b >= 0x20);
					at[axis] = (at[axis] ?? 0) + (v & 1 ? ~(v >> 1) : v >> 1);
				}
				spots.push([(at[0] ?? 0) / 1e5, (at[1] ?? 0) / 1e5]);
			}
			return spots;
		});

const put = (d: Data, w: Walk): Data => ({ ...d, walks: { ...d.walks, [w.id]: w } });

export function startWalk(d: Data, now: number): Data {
	if (activeWalk(d)) return d;
	return put(d, {
		id: newId(),
		unit: walkUnit(d.settings.unit),
		startedAt: now,
		endedAt: null,
		pausedAt: null,
		pausedMs: 0,
		meters: 0,
		movingMs: 0,
		splits: [],
		route: "",
		last: null,
		updatedAt: now,
	});
}

function addPoint(w: Walk, p: Point): Walk {
	if ((p.accuracy ?? 0) > WORST_ACCURACY || p.at < w.startedAt) return w;
	const last = w.last;
	const here: Spot = [p.lat, p.lon];
	if (!last)
		return {
			...w,
			last: { lat: p.lat, lon: p.lon, at: p.at },
			route: `${w.route}${w.route && " "}${encode(here, [0, 0])}`,
			updatedAt: p.at,
		};
	const ms = p.at - last.at;
	if (ms <= 0) return w;
	const from: Spot = [last.lat, last.lon];
	const meters = metersBetween(from, here);
	const enough = Math.max(STEP, (p.accuracy ?? 0) * 0.6);
	const still = p.speed !== null && p.speed >= 0 && p.speed < 0.3;
	if (meters < (still ? enough * 3 : enough) || meters / (ms / 1000) > TOP_SPEED) return w;
	// If you stood around first, only count about as long as the distance takes.
	const moved = Math.min(ms, Math.round((meters / SLOW) * 1000));
	const total = w.meters + meters;
	const unit = metersIn(w.unit);
	const splits = [...w.splits];
	while (total >= (splits.length + 1) * unit) {
		const share = ((splits.length + 1) * unit - w.meters) / meters;
		splits.push(Math.round(w.movingMs + moved * share));
	}
	return {
		...w,
		meters: total,
		movingMs: w.movingMs + moved,
		splits,
		last: { lat: p.lat, lon: p.lon, at: p.at },
		route: w.route + encode(here, from),
		updatedAt: p.at,
	};
}
export function addPoints(d: Data, points: Point[]): Data {
	const w = activeWalk(d);
	if (!w || w.pausedAt !== null) return d;
	const next = [...points].sort((a, b) => a.at - b.at).reduce(addPoint, w);
	return next === w ? d : put(d, next);
}

export function pauseWalk(d: Data, now: number): Data {
	const w = activeWalk(d);
	return w && w.pausedAt === null ? put(d, { ...w, pausedAt: now, updatedAt: now }) : d;
}
export function resumeWalk(d: Data, now: number): Data {
	const w = activeWalk(d);
	if (!w || w.pausedAt === null) return d;
	// Wherever you went while paused isn't part of the walk, so the next point starts a new line.
	return put(d, { ...w, pausedAt: null, pausedMs: w.pausedMs + (now - w.pausedAt), last: null, updatedAt: now });
}
/** Ends a walk. One that never went anywhere isn't kept. */
export function finishWalk(d: Data, now: number): Data {
	const w = activeWalk(d);
	if (!w) return d;
	if (w.meters < 20) return deleteWalk(d, w.id);
	return put(d, { ...w, pausedAt: null, endedAt: w.pausedAt ?? now, updatedAt: now });
}
/** Finished by accident: carry on. The gap counts as a pause. */
export function reopenWalk(d: Data, id: string, now: number): Data {
	const w = d.walks[id];
	if (!w || w.endedAt === null || activeWalk(d)) return d;
	return put(d, { ...w, endedAt: null, pausedMs: w.pausedMs + (now - w.endedAt), last: null, updatedAt: now });
}
export function deleteWalk(d: Data, id: string): Data {
	const { [id]: _, ...walks } = d.walks;
	return { ...d, walks };
}
/** Ends a walk you forgot about, dated when you last moved. */
export function closeStaleWalk(d: Data, now: number): Data {
	const w = activeWalk(d);
	if (!w) return d;
	const last = w.pausedAt ?? w.last?.at ?? w.startedAt;
	return now - last > (w.pausedAt === null ? 2 : 6) * HOUR ? finishWalk(d, last) : d;
}

/** Time on the clock, leaving out pauses. */
export const walkMs = (w: Walk, now: number) =>
	Math.max(0, (w.endedAt ?? w.pausedAt ?? now) - w.startedAt - w.pausedMs);
/** Time for one mile or kilometer while moving. Too short a walk doesn't have one yet. */
export const walkPace = (w: Walk) => (w.meters < 50 ? null : (w.movingMs / w.meters) * metersIn(w.unit));
/** How long each full mile or kilometer took. */
export const splitTimes = (w: Walk) => w.splits.map((ms, i) => ms - (w.splits[i - 1] ?? 0));

export const clock = (ms: number) => {
	const s = Math.floor(ms / 1000);
	const two = (n: number) => String(n).padStart(2, "0");
	const h = Math.floor(s / 3600);
	return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
};
export const distance = (w: Walk) => (w.meters / metersIn(w.unit)).toFixed(2);
