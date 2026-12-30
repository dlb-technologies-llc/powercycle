import { isRampSet, maxFromSet } from "./maxes";
import { sessionSets } from "./records";
import type { Data, Session, SetLog, Unit } from "./types";
import { convertWeight, estimateMax, roundTo, weightStep } from "./weights";

// How the main lift went against the times before. Rounds ask for different weights and reps, so the only
// fair comparison is the max a hard set points to. Planned sets with reps to spare say nothing about it.

/** Above this many reps, a max can't be estimated from a set. */
const MOST_REPS = 10;
/** Below this RPE, a set while finding a max was too easy to go by. */
const HARD_RPE = 7;

const mainSetsDone = (d: Data, session: Session) =>
	sessionSets(d, session.id).filter((s) => s.kind === "main" && s.status === "done");
/** The sets that show what you had in you that day. While finding a max that's only the top one, since it sets your max. */
function hardSets(d: Data, session: Session): SetLog[] {
	const sets = mainSetsDone(d, session).filter((s) => s.reps >= 1 && s.reps <= MOST_REPS);
	const [top] = sets
		.filter((s) => isRampSet(d, s))
		.sort((a, b) => b.weight - a.weight || maxFromSet(b) - maxFromSet(a));
	if (top) return top.rpe !== null && top.rpe >= HARD_RPE ? [top] : [];
	return sets.filter((s) => s.amrap);
}
/** An all-out single only shows you're at least that strong, so it would make a heavy week look like a bad one. */
const pointsToMax = (d: Data, set: SetLog) => set.reps > 1 || isRampSet(d, set);
const maxFrom = (d: Data, set: SetLog, unit: Unit) =>
	convertWeight(
		isRampSet(d, set) ? maxFromSet(set) : roundTo(estimateMax(set.weight, set.reps), weightStep(set.unit)),
		set.unit,
		unit,
	);

export interface LiftComparison {
	unit: Unit;
	/** The max today's hard sets point to, against the last workout of this lift that had any. */
	estimate: { max: number; before: { max: number; at: number }; isBest: boolean } | null;
	/** A set heavier than you've ever done for that many reps. */
	bestForReps: { weight: number; reps: number } | null;
}
/** Null when there's nothing honest to say: no hard set today, or none before to compare it with. */
export function compareLift(d: Data, session: Session): LiftComparison | null {
	const hard = hardSets(d, session);
	const [first] = hard;
	if (!first) return null;
	const { unit, slot: lift } = first;
	const earlier = Object.values(d.sessions)
		.filter((s) => s.startedAt < session.startedAt && mainSetsDone(d, s)[0]?.slot === lift)
		.sort((a, b) => b.startedAt - a.startedAt);

	const maxOf = (s: Session) =>
		Math.max(
			0,
			...hardSets(d, s)
				.filter((set) => pointsToMax(d, set))
				.map((set) => maxFrom(d, set, unit)),
		);
	const max = maxOf(session);
	const [latest, ...older] = earlier.map((s) => ({ max: maxOf(s), at: s.startedAt })).filter((x) => x.max > 0);

	const earlierSets = earlier.flatMap((s) => mainSetsDone(d, s));
	const bestForReps = hard
		.filter(
			(set) =>
				// Only if you've done that many before. The first time is always the most, which says nothing.
				earlierSets.some((s) => s.reps === set.reps) &&
				earlierSets.every((s) => s.reps < set.reps || convertWeight(s.weight, s.unit, unit) < set.weight),
		)
		.sort((a, b) => b.weight - a.weight)[0];
	const estimate = max && latest ? { max, before: latest, isBest: [latest, ...older].every((x) => x.max < max) } : null;
	if (!estimate && !bestForReps) return null;
	return { unit, estimate, bestForReps: bestForReps ? { weight: bestForReps.weight, reps: bestForReps.reps } : null };
}
