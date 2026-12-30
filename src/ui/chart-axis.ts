/** Round numbers that cover a range with few lines: the first step that needs no more than `most` gaps. */
export function axisTicks(low: number, high: number, steps: readonly number[], most = 4): number[] {
	const gaps = (step: number) => Math.max(1, Math.ceil(high / step) - Math.floor(low / step));
	const step = steps.find((s) => gaps(s) <= most) ?? Math.max(...steps, (high - low) / most);
	const first = Math.floor(low / step);
	return Array.from({ length: gaps(step) + 1 }, (_, i) => (first + i) * step);
}
