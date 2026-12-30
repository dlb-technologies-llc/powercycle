import { isFindingMaxes } from "./cycle";
import { mainRestSec } from "./rest";
import { type Cycle, type Data, LIFTS, type Lift, type SetLog } from "./types";
import { estimateMax, roundTo, weightStep } from "./weights";

// Finding your maxes, and working out new ones from a finished cycle.
// A ramp is the main lift while finding a max: sets that get heavier until you name one your top set.

/** The RPE a top set should feel like: [easiest, hardest]. */
export const TOP_SET_RPE: [number, number] = [8, 9];
/** Estimates are unreliable above this many reps, so those sets don't count. */
export const MOST_REPS = 10;

/** A main lift set in a workout that's finding your max. */
export const isRampSet = (d: Data, set: SetLog) => {
	const session = d.sessions[set.sessionId];
	return set.kind === "main" && !!session && isFindingMaxes(d.cycles[session.cycleId], session.round);
};

/** What to do after a ramp set, scaled from what you just lifted. Once a set is hard, only the smallest jump. */
export function nextRampSet(d: Data, last: SetLog) {
	const session = d.sessions[last.sessionId];
	const cycle = session && d.cycles[session.cycleId];
	if (!session || !cycle || !isRampSet(d, last)) return null;
	const usual = cycle.program.rounds[session.round]?.sets ?? [];
	const from = usual[last.idx];
	const to = usual[last.idx + 1];
	const step = weightStep(last.unit);
	const hard = last.rpe !== null && last.rpe >= TOP_SET_RPE[0];
	const growth = from && to && !hard ? to.pct / from.pct : 1;
	return {
		weight: Math.max(last.weight + step, roundTo(last.weight * growth, step)),
		reps: (to ?? usual.at(-1))?.reps ?? 3,
		restSec: mainRestSec(d.settings, to?.pct ?? 1),
	};
}

/** The reps you did and the ones you had left. With no RPE, it assumes you had none. */
export const possibleReps = (set: SetLog) => set.reps + (set.rpe === null ? 0 : Math.floor(10 - set.rpe));
/** The max a hard set points to. */
export const maxFromSet = (set: SetLog) => roundTo(estimateMax(set.weight, possibleReps(set)), weightStep(set.unit));

/** Finished sets from this lift's workouts in a cycle, with few enough reps to estimate a max from. */
const setsToEstimateFrom = (d: Data, cycle: Cycle, lift: Lift) =>
	Object.values(d.sets).filter((s) => {
		if (s.status !== "done" || s.reps < 1 || s.reps > MOST_REPS) return false;
		const session = d.sessions[s.sessionId];
		return session?.cycleId === cycle.id && cycle.program.days[session.day]?.lift === lift;
	});

/** Your heaviest set while finding a max. */
export const topSet = (d: Data, cycle: Cycle, lift: Lift): SetLog | null =>
	setsToEstimateFrom(d, cycle, lift)
		.filter((s) => isRampSet(d, s))
		.sort((a, b) => b.weight - a.weight || maxFromSet(b) - maxFromSet(a))[0] ?? null;

/** The max to work from: the one you just found, or the one the cycle started with. */
export const workingMax = (d: Data, cycle: Cycle, lift: Lift) => {
	const top = topSet(d, cycle, lift);
	return top ? maxFromSet(top) : cycle.maxes[lift];
};

export interface MaxSuggestion {
	current: number;
	suggested: number;
	/** The set it came from; null when there was nothing to go on. */
	from: SetLog | null;
}
const MOST_RAISED = 1.05;
const CLEAR_MISS = 0.95;
/**
 * From your all-out sets. A raise comes from the heaviest one, the closest thing to a real max, and is
 * at most 5% a cycle. It only goes down when even your best effort was more than 5% under.
 */
function suggestMax(d: Data, cycle: Cycle, lift: Lift): MaxSuggestion {
	const current = cycle.maxes[lift];
	const step = weightStep(cycle.unit);
	const estimate = (s: SetLog) => estimateMax(s.weight, s.reps);
	const allOut = setsToEstimateFrom(d, cycle, lift).filter((s) => s.amrap);
	const heaviest = [...allOut].sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
	const best = [...allOut].sort((a, b) => estimate(b) - estimate(a))[0];
	if (!heaviest || !best) return { current, suggested: current, from: null };
	const limit = Math.max(current + step, roundTo(current * MOST_RAISED, step));
	const raised = Math.min(roundTo(estimate(heaviest), step), limit);
	if (raised > current) return { current, suggested: raised, from: heaviest };
	if (estimate(best) < current * CLEAR_MISS) return { current, suggested: roundTo(estimate(best), step), from: best };
	return { current, suggested: current, from: heaviest };
}
/** Maxes for the next cycle: the ones you found, if that's what this cycle was for, or from how training went. */
export function suggestMaxes(d: Data, cycle: Cycle): Record<Lift, MaxSuggestion> {
	const found = cycle.program.rounds.some((r) => r.test);
	const suggest = (lift: Lift): MaxSuggestion =>
		found
			? { current: cycle.maxes[lift], suggested: workingMax(d, cycle, lift), from: topSet(d, cycle, lift) }
			: suggestMax(d, cycle, lift);
	return Object.fromEntries(LIFTS.map((lift) => [lift, suggest(lift)])) as Record<Lift, MaxSuggestion>;
}
