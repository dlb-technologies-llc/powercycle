// The whole look lives here. Screens can't set colors, sizes or fonts (test/design.test.ts checks).

export const color = {
	page: "#150e22",
	fill: "#251a38",
	raised: "#33264b",
	line: "#33264b",
	/** Bars and outlines with no heat: second lifts, skipped work. */
	track: "#75649a",
	ink: "#fdf3e4",
	soft: "#b9acd0",
	now: "#fec287",
	danger: "#ff9a8c",
	scrim: "#08040fcc",
};

// Color means one thing: how close a weight is to your max. The scale is the kind used in
// scientific plots, where each step up also gets lighter, so it reads without color vision.
const SCALE: [number, [number, number, number]][] = [
	[0.45, [88, 36, 130]],
	[0.6, [140, 41, 129]],
	[0.7, [183, 55, 121]],
	[0.8, [226, 77, 101]],
	[0.88, [247, 118, 92]],
	[0.95, [254, 164, 110]],
	[1, [254, 207, 146]],
];
/** The color for a share of max, from 0 to 1. */
export function heat(pct: number) {
	const hi = SCALE.findIndex(([p]) => p >= pct);
	const b = SCALE[hi === -1 ? SCALE.length - 1 : hi];
	const a = SCALE[hi === -1 ? SCALE.length - 1 : Math.max(0, hi - 1)];
	if (!a || !b) return color.track;
	const t = b[0] === a[0] ? 0 : (pct - a[0]) / (b[0] - a[0]);
	return `rgb(${a[1].map((v, i) => Math.round(v + ((b[1][i] ?? v) - v) * t)).join(", ")})`;
}
/** Text that stays readable on that color. */
export const onHeat = (pct: number) => (pct >= 0.77 ? color.page : color.ink);

const medium = "EncodeSans_500Medium";
const semi = "EncodeSans_600SemiBold";
const wide = "EncodeSansExpanded_700Bold";
export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 36 };
export const radius = 14;
/** Two button heights: `action` for the one main thing on a screen, `control` for all others. */
export const height = { action: 68, control: 48, row: 44 };

export const type = {
	/** The one number that matters right now. */
	hero: { fontFamily: wide, fontSize: 100, lineHeight: 104, letterSpacing: -5 },
	heroLong: { fontFamily: wide, fontSize: 72, lineHeight: 104, letterSpacing: -3 },
	title: { fontFamily: wide, fontSize: 38, lineHeight: 44, letterSpacing: -1.2 },
	load: { fontFamily: wide, fontSize: 28, lineHeight: 34, letterSpacing: -0.8 },
	figure: { fontFamily: wide, fontSize: 15, lineHeight: 20, letterSpacing: -0.4 },
	heading: { fontFamily: semi, fontSize: 19, lineHeight: 25, letterSpacing: -0.2 },
	strong: { fontFamily: semi, fontSize: 16, lineHeight: 22 },
	body: { fontFamily: medium, fontSize: 16, lineHeight: 23 },
	small: { fontFamily: medium, fontSize: 14, lineHeight: 19 },
};
export type TypeName = keyof typeof type;
