import { isRampSet } from "./maxes";
import { sessionSets } from "./records";
import { AWAY } from "./rest";
import type { Data, SetLog } from "./types";

// About how long sets take, so you can tell whether a workout fits before your next meeting.
// It's measured from one Done to the next, which covers the rest, getting ready and the set itself.

/** Getting ready and lifting, until we know better. */
const SET_SEC = 45;
/** Closer together than this, sets were logged after the fact. */
const SHORTEST_GAP = 20_000;
/** How many gaps it takes to trust your own pace over the plan, and how far back to look. */
const ENOUGH = 5;
const MOST_RECENT = 20;

/** Your pace differs most by how long you're meant to rest, and by whether it's the main lift. */
const paceKey = (set: SetLog) => `${set.kind} ${set.restSec}`;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Seconds from finishing a set like this one to finishing the next. */
function usualGaps(d: Data) {
	const done = Object.values(d.sets)
		.filter((s) => s.status === "done" && s.doneAt !== null)
		.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
	const gaps = new Map<string, number[]>();
	done.forEach((set, i) => {
		const next = done[i - 1];
		if (!next || next.sessionId !== set.sessionId) return;
		const gap = (next.doneAt ?? 0) - (set.doneAt ?? 0);
		if (gap < SHORTEST_GAP || gap > AWAY) return;
		const known = gaps.get(paceKey(set)) ?? [];
		if (known.length < MOST_RECENT) gaps.set(paceKey(set), [...known, gap / 1000]);
	});
	return (set: SetLog) => {
		const known = gaps.get(paceKey(set)) ?? [];
		return known.length < ENOUGH ? set.restSec + SET_SEC : median(known);
	};
}

/**
 * Minutes to do these sets, to the nearest 5 because it's only an estimate. Zero means hardly any.
 * If you're resting, pass the set you just did.
 */
export function estimateMinutes(d: Data, sets: readonly SetLog[], restingAfter?: SetLog): number {
	if (!sets.length) return 0;
	const gapAfter = usualGaps(d);
	const untilFirst = restingAfter ? gapAfter(restingAfter) : SET_SEC;
	const seconds = sets.slice(0, -1).reduce((sum, set) => sum + gapAfter(set), untilFirst);
	return Math.round(seconds / 300) * 5;
}

/** Minutes left in a workout. Null while finding a max, since nobody knows how many sets that takes. */
export function minutesLeft(d: Data, sessionId: string): number | null {
	const pending = sessionSets(d, sessionId).filter((s) => s.status === "pending");
	if (pending.some((s) => isRampSet(d, s))) return null;
	const last = d.rest ? d.sets[d.rest.setId] : undefined;
	return estimateMinutes(d, pending, last?.sessionId === sessionId ? last : undefined);
}
