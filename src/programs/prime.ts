import type { Program, Slot } from "../engine/types";

// Based on the free PRIME Powerbuilding spreadsheet (checked against the original workbook, Dec 2026).
// Main lift percentages, reps, exercise choices and rep ranges are the original's. What we changed, and why:
// - Only the last main set is all-out. The original does two in a row, which adds fatigue for the same information.
// - Second lifts: 4 sets at RPE 7-8, not 6 at RPE 5-7. Accessories: 3 at RPE 8-9, not 6 climbing from 5 to 10.
//   Muscle growth improves closer to failure while strength is much the same (Robinson 2024), so fewer,
//   harder sets take less time. Published programs load variations this way (e.g. Ripped Body: 3 sets, RPE 7-8).
// - The light week halves second lifts and accessories. The original only lightens the main lift.
// - `pct` on slots is only our first-time weight guess. After that it's what you used last time.
// Check you have permission from the program's author before publishing this file.

const set = (pct: number, reps: number, amrap = false) => ({ pct, reps, amrap });
const bb = (name: string) => ({ name, barbell: true });
const o = (name: string, pct?: number) => (pct === undefined ? { name } : { name, pct });
const extra = (key: string, pct: number, reps: [number, number], options: Slot["options"]): Slot => ({
	key,
	pct,
	reps,
	options,
	sets: 3,
	reserve: [1, 2],
});

const TRICEPS = [o("Overhead extension"), o("Skullcrusher"), o("Pushdown")];
const CURLS = [o("Curl"), o("Hammer curl"), o("Preacher curl"), o("Concentration curl"), o("High cable curl")];

export const prime: Program = {
	id: "prime",
	name: "PRIME Powerbuilding",
	rounds: [
		{
			name: "Fives",
			light: false,
			test: false,
			sets: [set(0.45, 10), set(0.55, 5), set(0.65, 5), set(0.75, 5), set(0.85, 5), set(0.85, 5, true)],
		},
		{
			name: "Threes",
			light: false,
			test: false,
			sets: [set(0.5, 8), set(0.6, 3), set(0.7, 3), set(0.8, 3), set(0.9, 3), set(0.9, 3, true)],
		},
		{
			name: "Peak",
			light: false,
			test: false,
			sets: [set(0.5, 10), set(0.7, 5), set(0.8, 3), set(0.85, 2), set(0.9, 1), set(0.95, 1, true)],
		},
		{
			name: "Deload",
			light: true,
			test: false,
			sets: [set(0.5, 10), set(0.6, 8), set(0.7, 5), set(0.7, 5), set(0.7, 5), set(0.7, 5)],
		},
	],
	days: [
		{
			lift: "squat",
			name: "Squat",
			secondary: {
				key: "squat-2",
				pct: 0.6,
				sets: 4,
				reps: [6, 10],
				reserve: [2, 3],
				options: [bb("Pause squat"), bb("Front squat"), bb("Box squat")],
			},
			extras: [
				extra("legs", 0.45, [8, 12], [o("Leg press"), o("Hack squat"), o("Lunge", 0.2), bb("Front squat")]),
				extra("quads", 0.25, [10, 15], [o("Leg extension")]),
				extra("hamstrings", 0.25, [10, 15], [o("Leg curl"), bb("Romanian deadlift")]),
				extra("calves", 0.3, [10, 15], [o("Seated calf raise"), o("Standing calf raise")]),
			],
		},
		{
			lift: "bench",
			name: "Bench press",
			secondary: {
				key: "bench-2",
				pct: 0.6,
				sets: 4,
				reps: [6, 10],
				reserve: [2, 3],
				options: [bb("Incline bench press"), bb("Decline bench press"), o("Dumbbell press", 0.25)],
			},
			extras: [
				extra("chest", 0.45, [8, 12], [o("Incline press"), o("Decline press"), o("Flat press")]),
				extra("flies", 0.1, [10, 15], [o("Chest fly")]),
				extra("triceps", 0.25, [10, 15], TRICEPS),
				extra("pushdown", 0.25, [10, 15], [o("Pushdown"), ...TRICEPS.slice(0, 2)]),
			],
		},
		{
			lift: "deadlift",
			name: "Deadlift",
			secondary: {
				key: "deadlift-2",
				pct: 0.55,
				sets: 4,
				reps: [6, 10],
				reserve: [2, 3],
				options: [
					bb("Romanian deadlift"),
					bb("Straight-leg deadlift"),
					bb("Deficit deadlift"),
					bb("Rack pull"),
					bb("Sumo deadlift"),
				],
			},
			extras: [
				extra("pulldowns", 0.3, [8, 15], [o("Pull-up", 0), o("Pulldown"), o("Face pull", 0.1)]),
				extra("rows", 0.35, [8, 15], [bb("Bent-over row"), o("Machine row"), o("Face pull", 0.1)]),
				extra("biceps", 0.1, [10, 15], CURLS),
				extra("cable-curls", 0.1, [10, 15], [o("High cable curl"), ...CURLS.slice(0, 3)]),
			],
		},
		{
			lift: "press",
			name: "Overhead press",
			secondary: {
				key: "press-2",
				pct: 0.15,
				sets: 4,
				reps: [10, 15],
				reserve: [1, 2],
				options: [o("Front raise"), o("Side raise"), o("Rear raise"), o("Shrug", 0.8), o("Face pull", 0.3)],
			},
			extras: [
				extra("side-delts", 0.15, [10, 15], [o("Side raise"), o("Rear raise"), o("Face pull", 0.3)]),
				extra("rear-delts", 0.15, [10, 15], [o("Rear raise"), o("Face pull", 0.3), o("Shrug", 0.8)]),
				extra("press-curls", 0.3, [8, 15], [o("Preacher curl"), ...CURLS.slice(0, 2)]),
				extra("press-triceps", 0.3, [8, 15], TRICEPS),
			],
		},
	],
};

const ramp = (pct: number, reps: number) => ({ pct, reps, amrap: false });
/**
 * For when you don't know your maxes: one workout per lift, working up to a hard set of 3 at RPE 8 to 9.
 * That estimates a max closely without attempting one, which suits someone coming back from a break.
 * Second lifts and accessories are kept light. The percentages are of a rough guess and only shape the jumps.
 */
export const findMaxes: Program = {
	...prime,
	id: "prime-find-maxes",
	rounds: [
		{
			name: "Find your maxes",
			light: true,
			test: true,
			sets: [ramp(0.4, 5), ramp(0.55, 5), ramp(0.7, 3), ramp(0.8, 3), ramp(0.87, 3), ramp(0.92, 3)],
		},
	],
};
