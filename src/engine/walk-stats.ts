import type { Unit, Walk } from "./types";

// A walk in numbers.

export const metersPer = (unit: Walk["unit"]) => (unit === "mi" ? 1609.344 : 1000);
export const distanceUnit = (unit: Unit): Walk["unit"] => (unit === "lb" ? "mi" : "km");

/** Time on the clock, leaving out pauses. */
export const walkMs = (walk: Walk, now: number) =>
	Math.max(0, (walk.endedAt ?? walk.pausedAt ?? now) - walk.startedAt - walk.pausedMs);
/** Time for one mile or kilometer while moving. Too short a walk doesn't have one yet. */
export const walkPace = (walk: Walk) =>
	walk.meters < 50 ? null : (walk.movingMs / walk.meters) * metersPer(walk.unit);
/** How long each full mile or kilometer took. */
export const splitTimes = (walk: Walk) => walk.splits.map((ms, i) => ms - (walk.splits[i - 1] ?? 0));

/** Miles or kilometers, to two decimals. */
export const formatDistance = (walk: Walk) => (walk.meters / metersPer(walk.unit)).toFixed(2);
/** 5:07, or 1:05:07 from an hour up. */
export function formatDuration(ms: number) {
	const total = Math.floor(ms / 1000);
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor(total / 60) % 60;
	const seconds = String(total % 60).padStart(2, "0");
	return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}
