import { routeTail } from "./route";
import type { Walk } from "./types";

// Where a walk really begins and ends. You might stand around before setting off, or forget to finish,
// so both ends are trimmed to real walking. Stops along the way always count.
// While you walk, a mark follows you: the walk as it was when you were last really walking.

const MINUTE = 60_000;
/** Meters in a minute that make it a minute of walking. An easy stroll is about 60. */
const WALKING = 30;
/** Under this many meters a minute for half an hour, and you've stopped. */
const STOPPED = 10;
const HALF_HOUR = 30 * MINUTE;
const BARELY_MOVED = (STOPPED * HALF_HOUR) / MINUTE;
/** Standing around this long before or after isn't part of the walk. */
const STOOD_AROUND = 2 * MINUTE;

type LastPlace = NonNullable<Walk["last"]>;
type Mark = NonNullable<LastPlace["mark"]>;
type DistanceLog = NonNullable<LastPlace["log"]>;

/** The walk so far, to go back to later. */
export const markWalk = (walk: Walk, at: number): Mark => ({
	at,
	meters: walk.meters,
	movingMs: walk.movingMs,
	splits: walk.splits.length,
	route: walk.route.length,
});

/** The last note made by a time, saying how far you'd gone. */
const noteBy = (log: DistanceLog, time: number) => log.filter(([at]) => at <= time).at(-1);
/** Notes how far you've gone, about every 15 seconds while moving, for the last half hour. */
export function noteDistance(log: DistanceLog, at: number, meters: number): DistanceLog {
	const [secondLast, last] = log.slice(-2);
	const kept = secondLast && last && at - secondLast[0] < 15_000 ? log.slice(0, -1) : log;
	const old = kept.filter(([time]) => time <= at - HALF_HOUR).length;
	// One older note stays, to say how far you'd gone when the half hour began.
	return [...kept.slice(Math.max(0, old - 1)), [at, meters]];
}

/** Looks at the last minute. If you were walking, the mark moves up to here. */
export function moveMark(walk: Walk): Walk {
	if (!walk.last) return walk;
	const { at, mark, log = [] } = walk.last;
	const minuteAgo = noteBy(log, at - MINUTE) ?? log[0];
	if (!minuteAgo || walk.meters - minuteAgo[1] < WALKING) return walk;
	const trimmed = mark ? walk : trimStart(walk, Math.max(minuteAgo[0], at - MINUTE), minuteAgo[1]);
	return trimmed.last ? { ...trimmed, last: { ...trimmed.last, mark: markWalk(trimmed, at) } } : trimmed;
}
/** You've only now set off, so the walk starts here and drops the meters before. */
function trimStart(walk: Walk, at: number, metersBefore: number): Walk {
	if (!walk.last || at - walk.startedAt < STOOD_AROUND) return walk;
	const meters = walk.meters - metersBefore;
	return {
		...walk,
		startedAt: at,
		meters,
		movingMs: Math.min(walk.movingMs, walk.last.at - at),
		splits: [],
		route: routeTail(walk.route, meters),
		last: {
			...walk.last,
			log: [
				[at, 0],
				[walk.last.at, meters],
			],
		},
	};
}

/** Whether you've barely moved for half an hour. */
export function hasStopped(walk: Walk, now: number) {
	if (!walk.last) return now - walk.updatedAt > HALF_HOUR;
	const halfHourAgo = noteBy(walk.last.log ?? [[walk.last.at, walk.meters]], now - HALF_HOUR);
	return !!halfHourAgo && walk.meters - halfHourAgo[1] < BARELY_MOVED;
}
const lastWalkedAt = (walk: Walk) => (walk.last ? (walk.last.mark?.at ?? walk.last.at) : walk.updatedAt);

/** Ends the walk with your last minute of walking, dropping what came after. */
function endAtMark(walk: Walk, now: number): Walk {
	const mark = walk.last?.mark;
	const kept = mark && {
		meters: mark.meters,
		movingMs: mark.movingMs,
		splits: walk.splits.slice(0, mark.splits),
		route: walk.route.slice(0, mark.route),
	};
	return { ...walk, ...kept, pausedAt: null, endedAt: lastWalkedAt(walk), last: null, updatedAt: now };
}
/** Ends a walk you forgot. If you only ever pottered about, there's nothing to keep. */
export function endForgottenWalk(walk: Walk, now: number): Walk {
	const ended = endAtMark(walk, now);
	const neverSetOff = walk.last && !walk.last.mark && walk.meters < BARELY_MOVED;
	return neverSetOff ? { ...ended, meters: 0 } : ended;
}
/** Ends a walk because you said so, leaving off any standing around at the end. */
export function endWalk(walk: Walk, now: number): Walk {
	const endedAt = walk.pausedAt ?? now;
	const mark = walk.last?.mark;
	const sinceMark = endedAt - lastWalkedAt(walk);
	// A slow finish is still walking, so only cut it if you'd really stopped.
	const strolled = walk.meters - (mark?.meters ?? 0) >= (STOPPED * sinceMark) / MINUTE;
	return mark && sinceMark > STOOD_AROUND && !strolled
		? endAtMark(walk, now)
		: { ...walk, pausedAt: null, endedAt, last: null, updatedAt: now };
}
