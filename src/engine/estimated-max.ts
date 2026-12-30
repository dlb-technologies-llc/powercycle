import { isLightRound } from "./cycle";
import { isRampSet, MOST_REPS, maxFromSet, possibleReps, TOP_SET_RPE } from "./maxes";
import { sessionSets } from "./records";
import type { Data, Lift, Session, SetLog } from "./types";
import { convertWeight } from "./weights";

// How your max moves, from what you lifted. Rounds ask for different weights and reps, so the only fair way to
// compare them is the max a hard set points to. The summary and the charts both go by this.

/** Below this RPE, a set while finding a max was too easy to go by. */
const EASIEST_TOP_SET = 7;

/** Which main lift a workout is for. */
export const sessionLift = (d: Data, session: Session): Lift | null =>
	d.cycles[session.cycleId]?.program.days[session.day]?.lift ?? null;
export const mainSetsDone = (d: Data, session: Session) =>
	sessionSets(d, session.id).filter((s) => s.kind === "main" && s.status === "done" && s.reps >= 1);

/**
 * The sets that say something about your max, heaviest first: all-out sets, and any you called hard.
 * A planned set you didn't rate only shows you followed the plan. While finding a max it's only the top set.
 */
export function hardSets(d: Data, session: Session): SetLog[] {
	const sets = mainSetsDone(d, session)
		.filter((s) => possibleReps(s) <= MOST_REPS)
		.sort((a, b) => b.weight - a.weight || possibleReps(b) - possibleReps(a));
	const [heaviest] = sets;
	if (heaviest && isRampSet(d, heaviest))
		return heaviest.rpe !== null && heaviest.rpe >= EASIEST_TOP_SET ? [heaviest] : [];
	if (isLightRound(d.cycles[session.cycleId], session.round)) return [];
	return sets.filter((s) => s.amrap || (s.rpe !== null && s.rpe >= TOP_SET_RPE[0]));
}

export interface MaxEstimate {
	sessionId: string;
	/** When the workout began. */
	at: number;
	/** In the unit you use now. */
	max: number;
	/** The set it came from, as recorded. */
	from: SetLog;
}
/** Your estimated max after each workout of a lift that had a hard set, oldest first. Name an open workout to include it. */
export function maxEstimates(d: Data, lift: Lift, openSession?: Session): MaxEstimate[] {
	const estimates: MaxEstimate[] = [];
	const sessions = Object.values(d.sessions)
		.filter((s) => (s.endedAt !== null || s.id === openSession?.id) && sessionLift(d, s) === lift)
		.sort((a, b) => a.startedAt - b.startedAt);
	for (const session of sessions) {
		// The heaviest is the closest thing to a real max, as when a new cycle is worked out.
		const [from] = hardSets(d, session);
		if (!from) continue;
		const max = convertWeight(maxFromSet(from), from.unit, d.settings.unit);
		// One planned rep, done and not rated, shows you can lift at least that. It can't show you got weaker,
		// and as a first estimate it would make the next one look like a gain.
		const isOnlyAtLeast = from.planReps === 1 && from.reps === 1 && from.rpe === null;
		if (isOnlyAtLeast && max < (estimates.at(-1)?.max ?? max + 1)) continue;
		estimates.push({ sessionId: session.id, at: session.startedAt, max, from });
	}
	return estimates;
}
