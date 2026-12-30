import { findSlot, isLightRound } from "./cycle";
import { isRampSet, nextRampSet } from "./maxes";
import { newId, putSets, sessionSets } from "./records";
import { endRest } from "./rest";
import { currentSet, focusCurrentSet } from "./session";
import { suggestSet } from "./suggestions";
import type { Data, SetLog } from "./types";

// Logging sets: done, corrected or skipped.

export function completeSet(d: Data, setId: string, now: number): Data {
	const set = d.sets[setId];
	if (set?.status !== "pending") return d;
	const logged = putSets(endRest(d, now), [{ ...set, status: "done", doneAt: now, updatedAt: now }]);
	const next = focusCurrentSet(offerRampSet(logged, set, now), set.sessionId, now);
	const session = next.sessions[set.sessionId];
	const more = session && currentSet(next, session);
	return { ...next, rest: more ? { endsAt: now + set.restSec * 1000, total: set.restSec, setId } : null };
}
/** While finding a max there's always one more set, until you say the last one was your top set. */
function offerRampSet(d: Data, last: SetLog, now: number): Data {
	const offer = nextRampSet(d, last);
	if (!offer) return d;
	const { weight, reps } = offer;
	const fresh = { id: newId(), idx: last.idx + 1, planWeight: weight, planReps: reps, planRepsMax: reps };
	return putSets(d, [
		{ ...last, ...offer, ...fresh, rpe: null, restedSec: null, status: "pending", doneAt: null, updatedAt: now },
	]);
}

type SetChange = { weight?: number; reps?: number; rpe?: number | null };
/** Records what you actually did. Outside the main lift, your latest weight and reps carry to the sets after it. */
export function editSet(d: Data, setId: string, change: SetChange, now: number): Data {
	const set = d.sets[setId];
	if (!set) return d;
	const edited = { ...set, ...change, updatedAt: now };
	const after = sessionSets(d, set.sessionId).filter(
		(s) => s.ex === set.ex && s.exercise === set.exercise && s.idx > set.idx,
	);
	if (set.kind === "main") {
		// The set on offer follows from the one you just corrected.
		const [offered, ...others] = after;
		const offer = set.status === "done" && offered?.status === "pending" && !others.length && nextRampSet(d, edited);
		if (!offer) return putSets(d, [edited]);
		const { weight, reps } = offer;
		return putSets(d, [edited, { ...offered, weight, reps, planWeight: weight, updatedAt: now }]);
	}
	// RPE belongs to the one set, and a set you've already done since has the last word.
	const { rpe: _, ...carried } = change;
	if (!Object.keys(carried).length || after.some((s) => s.status === "done")) return putSets(d, [edited]);
	const pending = after.filter((s) => s.status === "pending");
	return putSets(d, [edited, ...pending.map((s) => ({ ...s, ...carried, updatedAt: now }))]);
}

/** Corrects the record after the fact, e.g. a set marked done by mistake. */
export function markSet(d: Data, setId: string, status: "done" | "skipped", now: number): Data {
	const set = d.sets[setId];
	if (!set) return d;
	const doneAt = status === "done" ? (set.doneAt ?? d.sessions[set.sessionId]?.endedAt ?? now) : null;
	return focusCurrentSet(putSets(d, [{ ...set, status, doneAt, updatedAt: now }]), set.sessionId, now);
}

/** Marks the ones still to do as skipped. */
function skipPending(d: Data, sets: readonly SetLog[], now: number): Data {
	const pending = sets.filter((s) => s.status === "pending");
	// The next set of a ramp was only an offer, so stopping there isn't skipping anything.
	const offered = new Set(pending.filter((s) => s.idx > 0 && isRampSet(d, s)).map((s) => s.id));
	const kept = offered.size
		? { ...d, sets: Object.fromEntries(Object.entries(d.sets).filter(([id]) => !offered.has(id))) }
		: d;
	return putSets(
		kept,
		pending.filter((s) => !offered.has(s.id)).map((s) => ({ ...s, status: "skipped" as const, updatedAt: now })),
	);
}
export function skipSet(d: Data, setId: string, now: number): Data {
	const set = d.sets[setId];
	return set ? focusCurrentSet(skipPending(d, [set], now), set.sessionId, now) : d;
}
export function skipExercise(d: Data, sessionId: string, ex: number, now: number): Data {
	const sets = sessionSets(d, sessionId).filter((s) => s.ex === ex);
	return focusCurrentSet(skipPending(d, sets, now), sessionId, now);
}
export const skipRemaining = (d: Data, sessionId: string, now: number): Data => ({
	...skipPending(d, sessionSets(d, sessionId), now),
	rest: null,
});

/** Your last ramp set was the top one. The rest of the workout now uses the max it points to. */
export function finishRamp(d: Data, sessionId: string, now: number): Data {
	const session = d.sessions[sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const day = cycle?.program.days[session?.day ?? -1];
	if (!session || !cycle || !day) return d;
	const next = skipExercise(d, sessionId, 0, now);
	const light = isLightRound(cycle, session.round);
	const refilled = sessionSets(next, sessionId).flatMap((s) => {
		const slot = findSlot(cycle, session, s.slot);
		if (s.status !== "pending" || !slot) return [];
		const { weight, reps } = suggestSet(next, cycle, day.lift, slot, s.exercise, light);
		return [{ ...s, weight, reps, planWeight: weight, updatedAt: now }];
	});
	return putSets(next, refilled);
}
