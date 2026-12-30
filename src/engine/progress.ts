import { shownCardio } from "./cardio";
import { type MaxEstimate, mainSetsDone, maxEstimates, sessionLift } from "./estimated-max";
import { MOST_REPS } from "./maxes";
import { sessionSets } from "./records";
import { trainingMs } from "./rest";
import { type Data, LIFTS, type Lift, type SetLog } from "./types";
import { walkMs } from "./walk-stats";
import { convertWeight, estimateMax } from "./weights";

// Whether training is working: how your maxes move, and how much time you put in.

const HALF_YEAR = 183 * 86_400_000;

/** Your estimated max for each lift over the last half year of lifting. */
export function maxHistory(d: Data): Record<Lift, MaxEstimate[]> {
	const history = {
		squat: maxEstimates(d, "squat"),
		bench: maxEstimates(d, "bench"),
		deadlift: maxEstimates(d, "deadlift"),
		press: maxEstimates(d, "press"),
	};
	const latest = Math.max(0, ...LIFTS.map((lift) => history[lift].at(-1)?.at ?? 0));
	for (const lift of LIFTS) history[lift] = history[lift].filter((point) => point.at >= latest - HALF_YEAR);
	return history;
}

/** A set this far under your best one was a warm-up or an easy day, not one to remember. */
const CLOSE_TO_BEST = 0.9;
/** Your best sets of a lift, heaviest first: each has more reps than any heavier one. */
export function bestSets(d: Data, lift: Lift): SetLog[] {
	const weight = (set: SetLog) => convertWeight(set.weight, set.unit, d.settings.unit);
	const sets = Object.values(d.sessions)
		.filter((session) => session.endedAt !== null && sessionLift(d, session) === lift)
		.flatMap((session) => mainSetsDone(d, session))
		.filter((s) => s.reps <= MOST_REPS)
		.sort((a, b) => weight(b) - weight(a) || b.reps - a.reps || (a.doneAt ?? 0) - (b.doneAt ?? 0));
	const strength = (s: SetLog) => estimateMax(weight(s), s.reps);
	const best = Math.max(0, ...sets.map(strength));
	let mostReps = 0;
	return sets.filter((s) => {
		if (s.reps <= mostReps) return false;
		mostReps = s.reps;
		return strength(s) >= best * CLOSE_TO_BEST;
	});
}

export interface TrainingWeek {
	/** Monday, midnight. */
	start: number;
	liftingMs: number;
	walkingMs: number;
	/** Rides, runs and rows. */
	cardioMs: number;
}
/** Local time, and by the calendar, since a week with a clock change isn't 7 times 24 hours. */
function mondayOf(at: number, weeksLater = 0) {
	const date = new Date(at);
	return new Date(
		date.getFullYear(),
		date.getMonth(),
		date.getDate() - ((date.getDay() + 6) % 7) + weeksLater * 7,
	).getTime();
}
/**
 * Time spent training in each of the last weeks, oldest first and this week last. Weeks off count as zero,
 * but weeks from before you had anything recorded aren't there at all.
 */
export function trainingWeeks(d: Data, now: number, most: number): TrainingWeek[] {
	const spent = [
		...Object.values(d.sessions)
			.filter((s) => s.endedAt !== null && !s.passed)
			.map((s) => ({ kind: "liftingMs" as const, at: s.startedAt, ms: trainingMs(s, sessionSets(d, s.id)) })),
		...Object.values(d.walks)
			.filter((walk) => walk.endedAt !== null)
			.map((walk) => ({ kind: "walkingMs" as const, at: walk.startedAt, ms: walkMs(walk, now) })),
		...shownCardio(d).map((entry) => ({
			kind: entry.kind === "walk" ? ("walkingMs" as const) : ("cardioMs" as const),
			at: entry.startedAt,
			ms: Math.max(0, entry.endedAt - entry.startedAt),
		})),
	].filter((x) => x.at <= now);
	const first = Math.min(...spent.map((x) => x.at));
	const weeks = Array.from({ length: most }, (_, i) => ({
		start: mondayOf(now, i - most + 1),
		liftingMs: 0,
		walkingMs: 0,
		cardioMs: 0,
	})).filter((week) => spent.length && week.start >= mondayOf(first));
	for (const { kind, at, ms } of spent) {
		const week = weeks.find((w) => w.start === mondayOf(at));
		if (week) week[kind] += ms;
	}
	return weeks;
}
export const weekMs = (week: TrainingWeek) => week.liftingMs + week.walkingMs + week.cardioMs;
/** What a usual week comes to, or null before there's a full one. This week isn't over, so it doesn't count. */
export function averageWeekMs(weeks: TrainingWeek[]) {
	const full = weeks.slice(0, -1);
	return full.length ? full.reduce((sum, week) => sum + weekMs(week), 0) / full.length : null;
}
