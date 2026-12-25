// The whole look lives here. Screens can't set colors, sizes or fonts (test/design.test.ts checks).

export const color = {
	page: "#ffffff",
	ink: "#0f1216",
	soft: "#5d6570",
	line: "#e4e7eb",
	fill: "#f3f4f6",
	track: "#cfd4da",
	/** Only for what's happening now: the current set, the timer, your pick. */
	now: "#1f4fd1",
	nowFill: "#edf2fe",
	danger: "#b42318",
	scrim: "#0f121699",
};

const medium = "InterTight_500Medium";
const semi = "InterTight_600SemiBold";
export const space = { xs: 4, s: 8, m: 16, l: 24, xl: 32 };
export const radius = 12;
/** Two button heights: `action` for the one main thing on a screen, `control` for all others. */
export const height = { action: 64, control: 48, row: 44 };

export const type = {
	title: { fontFamily: semi, fontSize: 32, lineHeight: 38, letterSpacing: -0.7 },
	load: { fontFamily: semi, fontSize: 44, lineHeight: 50, letterSpacing: -1.3 },
	heading: { fontFamily: semi, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
	strong: { fontFamily: semi, fontSize: 16, lineHeight: 22 },
	body: { fontFamily: medium, fontSize: 16, lineHeight: 22 },
	small: { fontFamily: medium, fontSize: 14, lineHeight: 19 },
};
export type TypeName = keyof typeof type;
