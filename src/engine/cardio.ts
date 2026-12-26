import type { Cardio, Data, Walk } from "./types";

// Workouts brought in from Peloton. They're a record only: nothing here changes your cycle.

/** Adds new workouts and refreshes ones already here. Ones you removed stay removed. */
export function saveCardio(d: Data, found: Omit<Cardio, "hidden">[]): Data {
	const cardio = { ...d.cardio };
	let changed = false;
	for (const x of found) {
		const old = cardio[x.id];
		const next = { ...x, hidden: old?.hidden ?? false };
		if (old && JSON.stringify({ ...old, updatedAt: 0 }) === JSON.stringify({ ...next, updatedAt: 0 })) continue;
		cardio[x.id] = next;
		changed = true;
	}
	return changed ? { ...d, cardio } : d;
}
export function hideCardio(d: Data, id: string, now: number): Data {
	const x = d.cardio[id];
	return x ? { ...d, cardio: { ...d.cardio, [id]: { ...x, hidden: true, updatedAt: now } } } : d;
}

/** The same outing measured twice: most of the shorter one falls inside the other. */
const same = (x: Cardio, w: Walk) => {
	if (w.endedAt === null) return false;
	const shared = Math.min(x.endedAt, w.endedAt) - Math.max(x.startedAt, w.startedAt);
	return shared > Math.min(x.endedAt - x.startedAt, w.endedAt - w.startedAt) / 2;
};
/** What to show and count. If you tracked a walk here as well, only ours counts. */
export function shownCardio(d: Data): Cardio[] {
	const walks = Object.values(d.walks);
	return Object.values(d.cardio).filter(
		(x) => !x.hidden && !(x.kind !== "ride" && x.kind !== "row" && walks.some((w) => same(x, w))),
	);
}
/** Meters on foot since a time, from walks here and on Peloton. */
export const metersWalked = (d: Data, since: number) =>
	[
		...Object.values(d.walks).filter((w) => (w.endedAt ?? 0) > since),
		...shownCardio(d).filter((x) => x.kind === "walk" && x.endedAt > since),
	].reduce((sum, x) => sum + (x.meters ?? 0), 0);

export const CARDIO_NAME: Record<Cardio["kind"], string> = { ride: "Ride", walk: "Walk", run: "Run", row: "Row" };
