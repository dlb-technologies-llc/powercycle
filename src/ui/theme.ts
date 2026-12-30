// Color means one thing: how close a weight is to your max. The scale is the kind used in
// scientific plots, where each step up also gets lighter, so it reads without color vision.
// Everything else (surfaces, text, fonts, corners) is in src/global.css.
const SCALE: [number, [number, number, number]][] = [
	[0.45, [88, 36, 130]],
	[0.6, [140, 41, 129]],
	[0.7, [183, 55, 121]],
	[0.8, [226, 77, 101]],
	[0.88, [247, 118, 92]],
	[0.95, [254, 164, 110]],
	[1, [254, 207, 146]],
];
// For the few places that take a color but not a class.
export const LIGHT = "#f7f3ee";
export const DARK = "#0d0a13";
export const PLACEHOLDER = "#6f6483";
/** Charts of anything other than share of max stay neutral: lines, then gridlines, then the card behind them. */
export const CHART_LINE = "#9c8bc0";
export const CHART_GRID = "#2c243b";
export const CHART_BACKGROUND = "#16111f";
/** Parts of a stacked bar, from its foot up. Each is a clear step darker, so they read without color vision. */
export const CHART_PARTS = [LIGHT, CHART_LINE, PLACEHOLDER] as const;
/** A bar with no heat of its own. */
export const PLAIN_BAR = "#4a3f60";
/** The color for a share of max, from 0 to 1. */
export function heat(pct: number) {
	const hi = SCALE.findIndex(([p]) => p >= pct);
	const b = SCALE[hi === -1 ? SCALE.length - 1 : hi];
	const a = SCALE[hi === -1 ? SCALE.length - 1 : Math.max(0, hi - 1)];
	if (!a || !b) return LIGHT;
	const t = b[0] === a[0] ? 0 : (pct - a[0]) / (b[0] - a[0]);
	return `rgb(${a[1].map((v, i) => Math.round(v + ((b[1][i] ?? v) - v) * t)).join(", ")})`;
}
/** Text that stays readable on that color. */
export const onHeat = (pct: number) => (pct >= 0.77 ? DARK : LIGHT);
