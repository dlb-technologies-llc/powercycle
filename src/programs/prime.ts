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

const mainSet = (pct: number, reps: number, amrap = false) => ({ pct, reps, amrap });
const barbell = (name: string) => ({ name, barbell: true });
const option = (name: string, pct?: number) => (pct === undefined ? { name } : { name, pct });
const accessory = (key: string, pct: number, reps: [number, number], options: Slot["options"]): Slot => ({
	key,
	pct,
	reps,
	options,
	sets: 3,
	reserve: [1, 2],
});

const TRICEPS = [option("Overhead extension"), option("Skullcrusher"), option("Pushdown")];
const CURLS = [
	option("Curl"),
	option("Hammer curl"),
	option("Preacher curl"),
	option("Concentration curl"),
	option("High cable curl"),
];

export const prime: Program = {
	id: "prime",
	name: "PRIME Powerbuilding",
	rounds: [
		{
			name: "Fives",
			light: false,
			test: false,
			sets: [
				mainSet(0.45, 10),
				mainSet(0.55, 5),
				mainSet(0.65, 5),
				mainSet(0.75, 5),
				mainSet(0.85, 5),
				mainSet(0.85, 5, true),
			],
		},
		{
			name: "Threes",
			light: false,
			test: false,
			sets: [
				mainSet(0.5, 8),
				mainSet(0.6, 3),
				mainSet(0.7, 3),
				mainSet(0.8, 3),
				mainSet(0.9, 3),
				mainSet(0.9, 3, true),
			],
		},
		{
			name: "Peak",
			light: false,
			test: false,
			sets: [
				mainSet(0.5, 10),
				mainSet(0.7, 5),
				mainSet(0.8, 3),
				mainSet(0.85, 2),
				mainSet(0.9, 1),
				mainSet(0.95, 1, true),
			],
		},
		{
			name: "Deload",
			light: true,
			test: false,
			sets: [mainSet(0.5, 10), mainSet(0.6, 8), mainSet(0.7, 5), mainSet(0.7, 5), mainSet(0.7, 5), mainSet(0.7, 5)],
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
				options: [barbell("Pause squat"), barbell("Front squat"), barbell("Box squat")],
			},
			extras: [
				accessory(
					"legs",
					0.45,
					[8, 12],
					[option("Leg press"), option("Hack squat"), option("Lunge", 0.2), barbell("Front squat")],
				),
				accessory("quads", 0.25, [10, 15], [option("Leg extension")]),
				accessory("hamstrings", 0.25, [10, 15], [option("Leg curl"), barbell("Romanian deadlift")]),
				accessory("calves", 0.3, [10, 15], [option("Seated calf raise"), option("Standing calf raise")]),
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
				options: [barbell("Incline bench press"), barbell("Decline bench press"), option("Dumbbell press", 0.25)],
			},
			extras: [
				accessory("chest", 0.45, [8, 12], [option("Incline press"), option("Decline press"), option("Flat press")]),
				accessory("flies", 0.1, [10, 15], [option("Chest fly")]),
				accessory("triceps", 0.25, [10, 15], TRICEPS),
				accessory("pushdown", 0.25, [10, 15], [option("Pushdown"), ...TRICEPS.slice(0, 2)]),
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
					barbell("Romanian deadlift"),
					barbell("Straight-leg deadlift"),
					barbell("Deficit deadlift"),
					barbell("Rack pull"),
					barbell("Sumo deadlift"),
				],
			},
			extras: [
				accessory("pulldowns", 0.3, [8, 15], [option("Pull-up", 0), option("Pulldown"), option("Face pull", 0.1)]),
				accessory("rows", 0.35, [8, 15], [barbell("Bent-over row"), option("Machine row"), option("Face pull", 0.1)]),
				accessory("biceps", 0.1, [10, 15], CURLS),
				accessory("cable-curls", 0.1, [10, 15], [option("High cable curl"), ...CURLS.slice(0, 3)]),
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
				options: [
					option("Front raise"),
					option("Side raise"),
					option("Rear raise"),
					option("Shrug", 0.8),
					option("Face pull", 0.3),
				],
			},
			extras: [
				accessory("side-delts", 0.15, [10, 15], [option("Side raise"), option("Rear raise"), option("Face pull", 0.3)]),
				accessory("rear-delts", 0.15, [10, 15], [option("Rear raise"), option("Face pull", 0.3), option("Shrug", 0.8)]),
				accessory("press-curls", 0.3, [8, 15], [option("Preacher curl"), ...CURLS.slice(0, 2)]),
				accessory("press-triceps", 0.3, [8, 15], TRICEPS),
			],
		},
	],
};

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
			sets: [mainSet(0.4, 5), mainSet(0.55, 5), mainSet(0.7, 3), mainSet(0.8, 3), mainSet(0.87, 3), mainSet(0.92, 3)],
		},
	],
};
