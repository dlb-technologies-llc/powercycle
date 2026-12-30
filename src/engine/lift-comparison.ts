import { hardSets, mainSetsDone, maxEstimates, sessionLift } from "./estimated-max";
import type { Data, Session, Unit } from "./types";
import { convertWeight } from "./weights";

// How the main lift went against the times before.

export interface LiftComparison {
	unit: Unit;
	/** Today's estimated max, and the last one if there is one. Best means better than every one before. */
	estimate: { max: number; before: { max: number; at: number } | null; isBest: boolean } | null;
	/** A set heavier than you've ever done for that many reps. */
	bestForReps: { weight: number; reps: number } | null;
}
/** Either part is null when there's nothing honest to say. */
export function compareLift(d: Data, session: Session): LiftComparison {
	const { unit } = d.settings;
	const lift = sessionLift(d, session);
	const estimates = lift ? maxEstimates(d, lift, session).filter((x) => x.at <= session.startedAt) : [];
	const today = estimates.at(-1)?.sessionId === session.id ? estimates.at(-1) : undefined;
	const earlier = today ? estimates.slice(0, -1) : [];
	const before = earlier.at(-1);

	const earlierSets = Object.values(d.sessions)
		.filter((s) => s.startedAt < session.startedAt && sessionLift(d, s) === lift)
		.flatMap((s) => mainSetsDone(d, s));
	const bestForReps = hardSets(d, session).find(
		(set) =>
			// Only if you've done that many before. The first time is always the most, which says nothing.
			earlierSets.some((s) => s.reps === set.reps) &&
			earlierSets.every(
				(s) => s.reps < set.reps || convertWeight(s.weight, s.unit, unit) < convertWeight(set.weight, set.unit, unit),
			),
	);
	return {
		unit,
		estimate: today
			? {
					max: today.max,
					before: before ? { max: before.max, at: before.at } : null,
					isBest: !!before && earlier.every((x) => x.max < today.max),
				}
			: null,
		bestForReps: bestForReps ? { weight: bestForReps.weight, reps: bestForReps.reps } : null,
	};
}
