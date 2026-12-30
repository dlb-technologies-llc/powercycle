import type { Cardio, Data, Walk } from "./types";

// Workouts brought in from Peloton. They're a record only: nothing here changes your cycle.

export const CARDIO_NAME: Record<Cardio["kind"], string> = { ride: "Ride", walk: "Walk", run: "Run", row: "Row" };

/**
 * Adds new workouts and refreshes ones already here. Ones you removed stay removed, and a number that
 * can no longer be read, say because you took back a permission, keeps the value it had.
 */
export function saveCardio(d: Data, found: Omit<Cardio, "hidden">[]): Data {
	const cardio = { ...d.cardio };
	let changed = false;
	for (const entry of found) {
		const old = cardio[entry.id];
		const next: Cardio = {
			...entry,
			meters: entry.meters ?? old?.meters ?? null,
			calories: entry.calories ?? old?.calories ?? null,
			heartRate: entry.heartRate ?? old?.heartRate ?? null,
			hidden: old?.hidden ?? false,
		};
		if (old && isSameRecord(old, next)) continue;
		cardio[entry.id] = next;
		changed = true;
	}
	return changed ? { ...d, cardio } : d;
}
/** Nothing new in it, apart from when it was brought in. */
const isSameRecord = (a: Cardio, b: Cardio) =>
	(Object.keys(b) as (keyof Cardio)[]).every((field) => field === "updatedAt" || a[field] === b[field]);

export function hideCardio(d: Data, id: string, now: number): Data {
	const entry = d.cardio[id];
	return entry ? { ...d, cardio: { ...d.cardio, [id]: { ...entry, hidden: true, updatedAt: now } } } : d;
}

/** What to show and count. If you tracked a walk here as well, only ours counts. */
export function shownCardio(d: Data): Cardio[] {
	const walks = Object.values(d.walks);
	return Object.values(d.cardio).filter((entry) => {
		const isOnFoot = entry.kind === "walk" || entry.kind === "run";
		return !entry.hidden && !(isOnFoot && walks.some((walk) => isSameOuting(entry, walk)));
	});
}
/** The same outing measured twice: most of the shorter one falls inside the other. */
function isSameOuting(entry: Cardio, walk: Walk) {
	if (walk.endedAt === null) return false;
	const shared = Math.min(entry.endedAt, walk.endedAt) - Math.max(entry.startedAt, walk.startedAt);
	return shared > Math.min(entry.endedAt - entry.startedAt, walk.endedAt - walk.startedAt) / 2;
}

/** Meters walked since a time, from walks here and on Peloton. */
export const metersWalked = (d: Data, since: number) =>
	[
		...Object.values(d.walks).filter((walk) => (walk.endedAt ?? 0) > since),
		...shownCardio(d).filter((entry) => entry.kind === "walk" && entry.endedAt > since),
	].reduce((sum, outing) => sum + (outing.meters ?? 0), 0);
