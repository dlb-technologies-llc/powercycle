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

/**
 * The weight that would have hit the effort target, from what you lifted and how many reps you had left.
 * Moves at least one step when you were off target, and never more than 15%, since people misjudge easy sets.
 */
export function matchEffort(
	set: { weight: number; reps: number; repsLeft: number; unit: Unit },
	[fewest, most]: readonly [number, number],
	aim: number,
) {
	const { weight, reps, repsLeft, unit } = set;
	if (!weight || (repsLeft >= fewest && repsLeft <= most)) return weight;
	const step = increment(unit);
	const ideal = (weight * (1 + (reps + repsLeft) / 30)) / (1 + (aim + (fewest + most) / 2) / 30);
	const capped = roundTo(Math.min(weight * 1.15, Math.max(weight * 0.85, ideal)), step);
	return repsLeft > most ? Math.max(weight + step, capped) : Math.max(0, Math.min(weight - step, capped));
}
