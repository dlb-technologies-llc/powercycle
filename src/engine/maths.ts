import type { Settings, Unit } from "./types";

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

/** Plates for one side, heaviest first. `short` is what can't be loaded in total. */
export function platesFor(weight: number, { bar, plates }: Pick<Settings, "bar" | "plates">) {
	let left = (weight - bar) / 2;
	const side: number[] = [];
	for (const p of [...plates].sort((a, b) => b - a)) {
		while (left >= p - 1e-9) {
			side.push(p);
			left -= p;
		}
	}
	return { side, short: weight < bar ? 0 : Number((left * 2).toFixed(3)), belowBar: weight < bar };
}

/** What to take off and put on, from the outside of the bar in. */
export function plateChange(from: number[], to: number[]) {
	let same = 0;
	while (same < from.length && from[same] === to[same]) same++;
	return { off: from.slice(same).reverse(), on: to.slice(same) };
}
