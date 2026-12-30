import { putSets } from "./records";
import type { Data, Session, SetLog, Settings } from "./types";

/** A gap longer than this means you left and came back. It isn't rest. */
export const AWAY = 20 * 60_000;

/** How long to rest after a main lift set. Light sets don't need a full rest. */
export const mainRestSec = (settings: Settings, pct: number) =>
	pct < 0.7 ? Math.min(60, settings.restMain) : settings.restMain;

/** Rest lasts until you start the next set, and records what you took. If you left and came back, that wasn't rest. */
export function endRest(d: Data, now: number): Data {
	const set = d.rest && d.sets[d.rest.setId];
	if (!set) return d;
	const took = Math.max(0, now - (set.doneAt ?? now));
	if (took > AWAY) return { ...d, rest: null };
	return { ...putSets(d, [{ ...set, restedSec: Math.round(took / 1000), updatedAt: now }]), rest: null };
}
/** Stops a rest you've been away too long for, and leaves any other running. */
export function dropStaleRest(d: Data, now: number): Data {
	const set = d.rest && d.sets[d.rest.setId];
	return set && now - (set.doneAt ?? now) > AWAY ? { ...d, rest: null } : d;
}

/** Time spent training, from the first tap to the last set, without the time you were away. */
export function trainingMs(session: Session, sets: readonly SetLog[]) {
	const times = [session.startedAt, ...sets.flatMap((s) => s.doneAt ?? [])].sort((a, b) => a - b);
	return times.reduce((sum, time, i) => {
		const gap = time - (times[i - 1] ?? time);
		return gap > AWAY ? sum : sum + gap;
	}, 0);
}
