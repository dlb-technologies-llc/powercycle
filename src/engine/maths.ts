import type { Unit } from "./types";

/** Smallest weight jump: 5 lb or 2.5 kg, as in the source program. */
export const increment = (unit: Unit) => (unit === "lb" ? 5 : 2.5);

export const roundTo = (weight: number, step: number) => Math.round(weight / step) * step;

export const percentOf = (max: number, pct: number, unit: Unit) =>
	// Trim float noise first, so 0.55 * 250 rounds the way it does on paper.
	roundTo(Number((max * pct).toFixed(6)), increment(unit));

/** Epley estimate of a one-rep max. */
export const estimateMax = (weight: number, reps: number) => (reps <= 1 ? weight * reps : weight * (1 + reps / 30));

export const convert = (weight: number, from: Unit, to: Unit) => {
	if (from === to) return weight;
	return roundTo(from === "lb" ? weight * 0.45359237 : weight / 0.45359237, increment(to));
};
