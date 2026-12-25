import type { Program, Slot } from "../engine/types";

// Percentages, reps and exercise choices come from the PRIME Powerbuilding spreadsheet,
// via the original PowerCycle app. First-time weight guesses (`pct` on slots) are ours.
// Check you have permission from the program's author before publishing this file.

const set = (pct: number, reps: number, amrap = false) => ({ pct, reps, amrap });
const bb = (name: string) => ({ name, barbell: true });
const o = (name: string, pct?: number) => (pct === undefined ? { name } : { name, pct });
const extra = (key: string, pct: number, reps: [number, number], options: Slot["options"]): Slot => ({
	key,
	pct,
	reps,
	options,
	sets: 6,
	reserve: [1, 4],
});

const TRICEPS = [o("Overhead extension"), o("Skullcrusher"), o("Pushdown")];
const CURLS = [o("Curl"), o("Hammer curl"), o("Preacher curl"), o("Concentration curl"), o("High cable curl")];

export const prime: Program = {
	id: "prime",
	name: "PRIME Powerbuilding",
	rounds: [
		{
			name: "Fives",
			sets: [set(0.45, 10), set(0.55, 5), set(0.65, 5), set(0.75, 5), set(0.85, 5, true), set(0.85, 5, true)],
		},
		{
			name: "Threes",
			sets: [set(0.5, 8), set(0.6, 3), set(0.7, 3), set(0.8, 3), set(0.9, 3, true), set(0.9, 3, true)],
		},
		{ name: "Peak", sets: [set(0.5, 10), set(0.7, 5), set(0.8, 3), set(0.85, 2), set(0.9, 1), set(0.95, 1, true)] },
		{ name: "Deload", sets: [set(0.5, 10), set(0.6, 8), set(0.7, 5), set(0.7, 5), set(0.7, 5), set(0.7, 5)] },
	],
	days: [
		{
			lift: "squat",
			name: "Squat",
			secondary: {
				key: "squat-2",
				pct: 0.6,
				sets: 6,
				reps: [6, 10],
				reserve: [3, 5],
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
				sets: 6,
				reps: [6, 10],
				reserve: [3, 5],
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
				sets: 6,
				reps: [6, 10],
				reserve: [3, 5],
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
				sets: 6,
				reps: [10, 15],
				reserve: [1, 4],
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
