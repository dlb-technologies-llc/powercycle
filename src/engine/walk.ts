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
/** Meters. */
const WORTH_KEEPING = 20;
/** Slower than this counts as standing still. */
const SLOW = 0.5;
const HOUR = 3_600_000;
const MINUTE = 60_000;
/** Meters in a minute that make it a minute of walking. An easy stroll is about 60. */
const WALKING = 30;
/** Under this many meters a minute for half an hour, and you've stopped. */
const STOPPED = 10;
const REVIEW = 30 * MINUTE;
const BARELY = (STOPPED * REVIEW) / MINUTE;
/** Standing around this long before or after isn't part of the walk. Stops along the way are. */
const STOOD = 2 * MINUTE;
/** This many points in a row at driving speed, about 20 seconds, means you're in a car. */
const DRIVING = 10;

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

type Mark = NonNullable<NonNullable<Walk["last"]>["mark"]>;
/** The walk so far, up to a place that counted. */
const markAt = (w: Walk, { at }: { at: number }): Mark => ({
	at,
	meters: w.meters,
	movingMs: w.movingMs,
	splits: w.splits.length,
	route: w.route.length,
});
type Log = [at: number, meters: number][];
/** How far you'd gone by then. */
const metersBy = (log: Log, at: number) => log.filter(([t]) => t <= at).at(-1);
/** Notes how far you've gone, about every 15 seconds while moving, for the last half hour. */
const note = (log: Log, at: number, meters: number): Log => {
	const [a, b] = log.slice(-2);
	const kept = a && b && at - a[0] < 15_000 ? log.slice(0, -1) : log;
	const old = kept.filter(([t]) => t <= at - REVIEW).length;
	return [...kept.slice(Math.max(0, old - 1)), [at, meters]];
};

/** You've only now set off, so the walk starts here. */
const beginAt = (w: Walk, [at, before]: Log[number]): Walk => {
	if (!w.last || at - w.startedAt < STOOD) return w;
	const meters = w.meters - before;
	const line = routeLines(w.route).at(-1) ?? [];
	let first = line.length - 1;
	for (let left = meters; first > 0 && left > 1; first--)
		left -= metersBetween(line[first] as Spot, line[first - 1] as Spot);
	const route = line
		.slice(Math.max(0, first))
		.map((x, i, all) => encode(x, all[i - 1] ?? [0, 0]))
		.join("");
	const log: Log = [
		[at, 0],
		[w.last.at, meters],
	];
	const movingMs = Math.min(w.movingMs, w.last.at - at);
	return { ...w, startedAt: at, meters, movingMs, splits: [], route, last: { ...w.last, log } };
};
/** Looks at the last minute. If you were walking, the walk now reaches here. */
const review = (w: Walk): Walk => {
	if (!w.last) return w;
	const { at, mark, log = [] } = w.last;
	const since = metersBy(log, at - MINUTE) ?? log[0];
	if (!since || w.meters - since[1] < WALKING) return w;
	const x = mark ? w : beginAt(w, [Math.max(since[0], at - MINUTE), since[1]]);
	return x.last ? { ...x, last: { ...x.last, mark: markAt(x, x.last) } } : x;
};
const lastWalked = (w: Walk) => (w.last ? (w.last.mark?.at ?? w.last.at) : w.updatedAt);
/** Whether you've barely moved for half an hour. */
const stopped = (w: Walk, now: number) => {
	if (!w.last) return now - w.updatedAt > REVIEW;
	const then = metersBy(w.last.log ?? [[w.last.at, w.meters]], now - REVIEW);
	return !!then && w.meters - then[1] < BARELY;
};
/** Ends the walk with your last minute of walking, dropping what came after. */
const endAtMark = (w: Walk, now: number): Walk => {
	const m = w.last?.mark;
	const kept = m && {
		meters: m.meters,
		movingMs: m.movingMs,
		splits: w.splits.slice(0, m.splits),
		route: w.route.slice(0, m.route),
	};
	return { ...w, ...kept, pausedAt: null, endedAt: lastWalked(w), last: null, updatedAt: now };
};
/** Ends a walk you forgot. If you only ever pottered about, there's nothing to keep. */
const forget = (w: Walk, now: number): Walk =>
	w.last && !w.last.mark && w.meters < BARELY ? { ...endAtMark(w, now), meters: 0 } : endAtMark(w, now);

function addPoint(w: Walk, p: Point): Walk {
	if ((p.accuracy ?? 0) > WORST_ACCURACY || p.at < w.startedAt) return w;
	if (w.last && p.at > w.last.at) {
		// Driving off with the walk still on: it ended where you got in.
		const fast = (p.speed ?? 0) > TOP_SPEED ? (w.last.fast ?? 0) + 1 : 0;
		if (fast >= DRIVING) return forget(w, p.at);
		if (fast) return { ...w, last: { ...w.last, fast } };
	}
	const last = w.last;
	const here: Spot = [p.lat, p.lon];
	const spot = { lat: p.lat, lon: p.lon, at: p.at };
	if (!last) {
		const route = `${w.route}${w.route && " "}${encode(here, [0, 0])}`;
		// After a pause you'd already been walking. At the start, that's still to be seen.
		const mark = w.pausedMs > 0 ? markAt({ ...w, route }, spot) : undefined;
		return { ...w, route, last: { ...spot, mark, log: [[p.at, w.meters]] }, updatedAt: p.at };
	}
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
	const next = {
		...w,
		meters: total,
		movingMs: w.movingMs + moved,
		splits,
		last: { ...spot, mark: last.mark, log: note(last.log ?? [[last.at, w.meters]], p.at, total) },
		route: w.route + encode(here, from),
		updatedAt: p.at,
	};
	return review(next);
}
/** Takes in a point, and ends the walk if you stopped long ago. This runs with the screen off too. */
const follow = (w: Walk, p: Point): Walk => {
	if (w.endedAt !== null) return w;
	const next = addPoint(w, p);
	return next.endedAt === null && stopped(next, p.at) ? forget(next, p.at) : next;
};
export function addPoints(d: Data, points: Point[]): Data {
	const w = activeWalk(d);
	if (!w || w.pausedAt !== null) return d;
	const next = [...points].sort((a, b) => a.at - b.at).reduce(follow, w);
	if (next === w) return d;
	return next.endedAt !== null && next.meters < WORTH_KEEPING ? deleteWalk(d, w.id) : put(d, next);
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
/** Ends a walk. One that never went anywhere isn't kept, and neither is time spent standing around at the end. */
export function finishWalk(d: Data, now: number): Data {
	const w = activeWalk(d);
	if (!w) return d;
	const end = w.pausedAt ?? now;
	const quiet = end - lastWalked(w);
	// A slow finish is still walking, so only cut it if you'd really stopped.
	const strolled = w.meters - (w.last?.mark?.meters ?? 0) >= (STOPPED * quiet) / MINUTE;
	const done =
		w.last?.mark && quiet > STOOD && !strolled
			? endAtMark(w, now)
			: { ...w, pausedAt: null, endedAt: end, last: null, updatedAt: now };
	return done.meters < WORTH_KEEPING ? deleteWalk(d, w.id) : put(d, done);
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
/** The same check when the app opens, in case no points came in. */
export function closeStaleWalk(d: Data, now: number): Data {
	const w = activeWalk(d);
	if (!w) return d;
	if (w.pausedAt !== null) return now - w.pausedAt > 6 * HOUR ? finishWalk(d, now) : d;
	if (!stopped(w, now)) return d;
	const done = forget(w, now);
	return done.meters < WORTH_KEEPING ? deleteWalk(d, w.id) : put(d, done);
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
