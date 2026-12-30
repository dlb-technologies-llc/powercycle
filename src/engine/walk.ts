import { newId } from "./records";
import type { Data, Walk } from "./types";
import { endForgottenWalk, endWalk, hasStopped } from "./walk-ending";
import { addPoint, type GpsPoint } from "./walk-points";
import { distanceUnit } from "./walk-stats";

// A walk from start to finish. Walks are separate from the cycle and never change a weight.

const HOUR = 3_600_000;
/** Meters. A shorter walk went nowhere. */
const WORTH_KEEPING = 20;

export const activeWalk = (d: Data) => Object.values(d.walks).find((w) => w.endedAt === null);

const putWalk = (d: Data, walk: Walk): Data => ({ ...d, walks: { ...d.walks, [walk.id]: walk } });
/** Saves a walk that's over, unless it never went anywhere. */
const keepIfWorthIt = (d: Data, walk: Walk): Data =>
	walk.meters < WORTH_KEEPING ? deleteWalk(d, walk.id) : putWalk(d, walk);

export function startWalk(d: Data, now: number): Data {
	if (activeWalk(d)) return d;
	return putWalk(d, {
		id: newId(),
		unit: distanceUnit(d.settings.unit),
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
export function addPoints(d: Data, points: GpsPoint[]): Data {
	const walk = activeWalk(d);
	if (!walk || walk.pausedAt !== null) return d;
	const next = [...points].sort((a, b) => a.at - b.at).reduce(addPoint, walk);
	if (next === walk) return d;
	return next.endedAt === null ? putWalk(d, next) : keepIfWorthIt(d, next);
}

export function pauseWalk(d: Data, now: number): Data {
	const walk = activeWalk(d);
	return walk && walk.pausedAt === null ? putWalk(d, { ...walk, pausedAt: now, updatedAt: now }) : d;
}
export function resumeWalk(d: Data, now: number): Data {
	const walk = activeWalk(d);
	if (!walk || walk.pausedAt === null) return d;
	// Wherever you went while paused isn't part of the walk, so the next point starts a new line.
	const pausedMs = walk.pausedMs + (now - walk.pausedAt);
	return putWalk(d, { ...walk, pausedAt: null, pausedMs, last: null, updatedAt: now });
}

export function finishWalk(d: Data, now: number): Data {
	const walk = activeWalk(d);
	return walk ? keepIfWorthIt(d, endWalk(walk, now)) : d;
}
/** Finished by accident: carry on. The gap counts as a pause. */
export function reopenWalk(d: Data, id: string, now: number): Data {
	const walk = d.walks[id];
	if (!walk || walk.endedAt === null || activeWalk(d)) return d;
	const pausedMs = walk.pausedMs + (now - walk.endedAt);
	return putWalk(d, { ...walk, endedAt: null, pausedMs, last: null, updatedAt: now });
}
export function deleteWalk(d: Data, id: string): Data {
	const { [id]: _, ...walks } = d.walks;
	return { ...d, walks };
}
/** Ends a walk you forgot, for when the app opens and no points came in to notice it. */
export function closeStaleWalk(d: Data, now: number): Data {
	const walk = activeWalk(d);
	if (!walk) return d;
	if (walk.pausedAt !== null) return now - walk.pausedAt > 6 * HOUR ? finishWalk(d, now) : d;
	return hasStopped(walk, now) ? keepIfWorthIt(d, endForgottenWalk(walk, now)) : d;
}
