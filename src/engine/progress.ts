import { shownCardio } from "./cardio";
import { isLightRound } from "./cycle";
import { isRampSet, MOST_REPS, maxFromSet, possibleReps, TOP_SET_RPE } from "./maxes";
import { sessionSets } from "./records";
import { trainingMs } from "./rest";
import { type Data, LIFTS, type Lift, type Session, type SetLog } from "./types";
import { walkMs } from "./walk-stats";
import { convertWeight, estimateMax } from "./weights";

// Whether training is working: how your maxes move, and how much time you put in.

const HALF_YEAR = 183 * 86_400_000;

/** Which main lift a set trained, if it was a main lift set you finished in a workout that's over. */
function finishedMainLift(d: Data, set: SetLog, session: Session): Lift | null {
	if (set.kind !== "main" || set.status !== "done" || set.reps < 1 || session.endedAt === null) return null;
	return d.cycles[session.cycleId]?.program.days[session.day]?.lift ?? null;
}

/**
 * Whether a set says anything about your max: all-out sets, sets while finding a max, and sets you called hard.
 * A planned set you didn't rate only shows you followed the plan.
 */
function showsMax(d: Data, set: SetLog, session: Session) {
	if (possibleReps(set) > MOST_REPS) return false;
	if (isRampSet(d, set)) return true;
	if (isLightRound(d.cycles[session.cycleId], session.round)) return false;
	return set.amrap || (set.rpe !== null && set.rpe >= TOP_SET_RPE[0]);
}

export interface MaxEstimate {
	/** When the workout began. */
	at: number;
	/** In the unit you use now. */
	max: number;
	/** The set it came from, as recorded. */
	from: SetLog;
}
/** Your estimated max for each lift over the last half year of lifting: one for each workout with a set to go by. */
export function maxHistory(d: Data): Record<Lift, MaxEstimate[]> {
	const history: Record<Lift, MaxEstimate[]> = { squat: [], bench: [], deadlift: [], press: [] };
	for (const session of Object.values(d.sessions).sort((a, b) => a.startedAt - b.startedAt)) {
		// The heaviest is the closest thing to a real max, as when a new cycle is worked out.
		const from = sessionSets(d, session.id)
			.filter((s) => finishedMainLift(d, s, session) && showsMax(d, s, session))
			.sort((a, b) => b.weight - a.weight || possibleReps(b) - possibleReps(a))[0];
		const lift = from && finishedMainLift(d, from, session);
		if (!lift) continue;
		const max = convertWeight(maxFromSet(from), from.unit, d.settings.unit);
		// One planned rep, done and not rated, shows you can lift at least that. It can't show you got weaker,
		// and as a first estimate it would make the next one look like a gain.
		const isOnlyAtLeast = from.planReps === 1 && from.reps === 1 && from.rpe === null;
		if (isOnlyAtLeast && max < (history[lift].at(-1)?.max ?? max + 1)) continue;
		history[lift].push({ at: session.startedAt, max, from });
	}
	const latest = Math.max(0, ...LIFTS.map((lift) => history[lift].at(-1)?.at ?? 0));
	for (const lift of LIFTS) history[lift] = history[lift].filter((point) => point.at >= latest - HALF_YEAR);
	return history;
}

/** A set this far under your best one was a warm-up or an easy day, not one to remember. */
const CLOSE_TO_BEST = 0.9;
/** Your best sets of a lift, heaviest first: each has more reps than any heavier one. */
export function bestSets(d: Data, lift: Lift): SetLog[] {
	const weight = (set: SetLog) => convertWeight(set.weight, set.unit, d.settings.unit);
	const sets = Object.values(d.sets)
		.filter((s) => {
			const session = d.sessions[s.sessionId];
			return s.reps <= MOST_REPS && !!session && finishedMainLift(d, s, session) === lift;
		})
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
