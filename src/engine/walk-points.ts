import { extendRoute, type LatLon, metersBetween, startRouteLine } from "./route";
import type { Walk } from "./types";
import { endForgottenWalk, hasStopped, markWalk, moveMark, noteDistance } from "./walk-ending";
import { metersPer } from "./walk-stats";

// Measuring a walk from GPS. Points come in roughly every couple of seconds and are never exact,
// so a point only counts once it's clearly somewhere new.

export interface GpsPoint {
	lat: number;
	lon: number;
	at: number;
	/** How far off it might be, in meters. */
	accuracy: number | null;
	/** Meters a second, when the phone knows it. */
	speed: number | null;
}

/** Points further off than this are ignored, in meters. */
const WORST_ACCURACY = 30;
/** Meters you must have moved before it counts. */
const SMALLEST_MOVE = 6;
// Speeds are in meters a second.
/** Faster than this isn't on foot: a GPS jump, or a car. */
const TOP_SPEED = 7;
/** Slower than this counts as standing still. */
const SLOWEST_WALK = 0.5;
/** The phone says you're standing, so a move has to be clearer to count. */
const STANDING_SPEED = 0.3;
/** This many points in a row at driving speed, about 20 seconds, means you're in a car. */
const DRIVING_POINTS = 10;

/** Takes in a point, and ends the walk if you stopped long ago. This runs with the screen off too. */
export function addPoint(walk: Walk, point: GpsPoint): Walk {
	if (walk.endedAt !== null) return walk;
	const next = measurePoint(walk, point);
	return next.endedAt === null && hasStopped(next, point.at) ? endForgottenWalk(next, point.at) : next;
}

function measurePoint(walk: Walk, point: GpsPoint): Walk {
	const { last } = walk;
	if ((point.accuracy ?? 0) > WORST_ACCURACY || point.at < walk.startedAt) return walk;
	if (!last) return beginLine(walk, point);
	if (point.at <= last.at) return walk;
	if ((point.speed ?? 0) > TOP_SPEED) {
		// Driving off with the walk still on: it ended where you got in.
		const fast = (last.fast ?? 0) + 1;
		return fast >= DRIVING_POINTS ? endForgottenWalk(walk, point.at) : { ...walk, last: { ...last, fast } };
	}
	// The odd fast reading while you stand still is only GPS, so it has to be in a row.
	if (last.fast && point.speed !== null) return measurePoint({ ...walk, last: { ...last, fast: undefined } }, point);
	const meters = metersBetween([last.lat, last.lon], [point.lat, point.lon]);
	const isRealMove = meters >= farEnough(point) && meters / ((point.at - last.at) / 1000) <= TOP_SPEED;
	return isRealMove ? moveMark(extendLine(walk, last, point, meters)) : walk;
}

/** The first point of a walk, or the first after a pause. */
function beginLine(walk: Walk, { lat, lon, at }: GpsPoint): Walk {
	const next = { ...walk, route: startRouteLine(walk.route, [lat, lon]), updatedAt: at };
	// After a pause you'd already been walking. At the start, that's still to be seen.
	const mark = walk.pausedMs > 0 ? markWalk(next, at) : undefined;
	return { ...next, last: { lat, lon, at, mark, log: [[at, walk.meters]] } };
}

/** Meters that are more than GPS wandering about. */
function farEnough({ accuracy, speed }: GpsPoint) {
	const enough = Math.max(SMALLEST_MOVE, (accuracy ?? 0) * 0.6);
	const isStanding = speed !== null && speed >= 0 && speed < STANDING_SPEED;
	return isStanding ? enough * 3 : enough;
}

function extendLine(walk: Walk, last: NonNullable<Walk["last"]>, point: GpsPoint, meters: number): Walk {
	const { lat, lon, at } = point;
	const from: LatLon = [last.lat, last.lon];
	// If you stood around first, only count about as long as the distance takes.
	const movedMs = Math.min(at - last.at, Math.round((meters / SLOWEST_WALK) * 1000));
	const total = walk.meters + meters;
	const splitMeters = metersPer(walk.unit);
	const splits = [...walk.splits];
	while (total >= (splits.length + 1) * splitMeters) {
		const share = ((splits.length + 1) * splitMeters - walk.meters) / meters;
		splits.push(Math.round(walk.movingMs + movedMs * share));
	}
	return {
		...walk,
		meters: total,
		movingMs: walk.movingMs + movedMs,
		splits,
		last: { lat, lon, at, mark: last.mark, log: noteDistance(last.log ?? [[last.at, walk.meters]], at, total) },
		route: extendRoute(walk.route, from, [lat, lon]),
		updatedAt: at,
	};
}
