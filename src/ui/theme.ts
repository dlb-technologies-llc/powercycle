import type { Lift, Unit } from "../engine/types";

// The whole look lives here. Screens can't set colors, sizes or fonts (test/design.test.ts checks).

export const font = {
	body: "HankenGrotesk_500Medium",
	strong: "HankenGrotesk_700Bold",
	number: "SairaSemiCondensed_600SemiBold",
};

export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 36 };
export const radius = { control: 14, sheet: 26 };
/** Two button heights: `action` for the one main thing on a screen, `control` for all others. */
export const height = { action: 72, control: 52 };

export const type = {
	display: { fontFamily: font.number, fontSize: 54, lineHeight: 54, letterSpacing: -1.2 },
	title: { fontFamily: font.number, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
	heading: { fontFamily: font.strong, fontSize: 19, lineHeight: 26 },
	strong: { fontFamily: font.strong, fontSize: 16, lineHeight: 23 },
	body: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
	small: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
	action: { fontFamily: font.strong, fontSize: 21, lineHeight: 27 },
	figure: { fontFamily: font.number, fontSize: 24, lineHeight: 30 },
	timer: { fontFamily: font.number, fontSize: 68, lineHeight: 72, letterSpacing: -1.5 },
};
export type TypeName = keyof typeof type;

const white = "#ffffff";
const ink = "#151a21";
export const danger = "#b3202a";
export const scrim = "#151a21b3";

/** Every color a component may use. Which set applies depends on where it sits. */
export interface Tone {
	page: string;
	ink: string;
	soft: string;
	line: string;
	control: string;
	track: string;
	accent: string;
	onAccent: string;
	statusBar: "light" | "dark";
}
export const neutral: Tone = {
	page: white,
	ink,
	soft: "#59636f",
	line: "#e1e5e9",
	control: "#eef1f3",
	track: "#d3d9de",
	accent: ink,
	onAccent: white,
	statusBar: "dark",
};
/** Each lift takes a competition plate color. `deep` is the same color at rest. */
export const lifts: Record<Lift, { name: string; bright: string; deep: string; pale: string }> = {
	squat: { name: "Squat", bright: "#c4242b", deep: "#74131a", pale: "#f6dcdd" },
	bench: { name: "Bench", bright: "#1d4fc4", deep: "#112f78", pale: "#dce5f9" },
	deadlift: { name: "Deadlift", bright: "#0b7a4b", deep: "#06482d", pale: "#d5ece1" },
	press: { name: "Press", bright: "#b0520a", deep: "#6b3105", pale: "#f7e3d1" },
};
export const liftTone = (lift: Lift): Tone => ({ ...neutral, accent: lifts[lift].bright });
export const restTone = (lift: Lift): Tone => ({
	page: lifts[lift].deep,
	ink: white,
	soft: "#ffffffe0",
	line: "#ffffff40",
	control: "#00000038",
	track: "#ffffff59",
	accent: white,
	onAccent: lifts[lift].deep,
	statusBar: "light",
});

/** Competition plate colors, with real relative sizes. */
export interface PlateLook {
	color: string;
	text: string;
	size: number;
	thick: number;
}
const p = (color: string, text: string, size: number, thick: number): PlateLook => ({ color, text, size, thick });
const steel = "#8b949e";
export const plates: Record<Unit, Record<number, PlateLook>> = {
	lb: {
		45: p("#1f57cf", white, 1, 30),
		35: p("#f2b705", ink, 0.88, 27),
		25: p("#0d8a55", white, 0.76, 25),
		10: p("#f4f5f6", ink, 0.58, 23),
		5: p("#cf2a31", white, 0.46, 20),
		2.5: p(steel, ink, 0.38, 26),
	},
	kg: {
		25: p("#cf2a31", white, 1, 30),
		20: p("#1f57cf", white, 1, 27),
		15: p("#f2b705", ink, 0.88, 25),
		10: p("#0d8a55", white, 0.72, 24),
		5: p("#f4f5f6", ink, 0.55, 21),
		2.5: p(steel, ink, 0.44, 26),
		1.25: p(steel, ink, 0.38, 32),
	},
};
export const otherPlate = p(steel, ink, 0.5, 28);
