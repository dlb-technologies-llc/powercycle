import { z } from "zod";

// One schema for everything we store. It types the app and validates imported backups, so a field here
// can't be renamed: it's also a database column and a key in every backup.
//
// The words used throughout the engine:
// - A program has rounds (weeks) and days (one per main lift). A round and a day together are one workout.
// - A cycle is one run through a program, from your maxes at the start.
// - A session is one time you trained a workout. The app calls it a workout too, since that's how you'd say it.
// - Main is the main lift, secondary the second lift, and extras the accessories.
// - A slot is a place in the program that several exercises can fill.
export const Unit = z.enum(["lb", "kg"]);
export const Lift = z.enum(["squat", "bench", "deadlift", "press"]);
export const LIFTS = Lift.options;

const Option = z.object({
	name: z.string(),
	/** Loaded on a barbell, so the app can show plates. */
	barbell: z.boolean().optional(),
	/** First-time weight guess as a fraction of the main lift's max. Overrides the slot's. */
	pct: z.number().optional(),
});
const Slot = z.object({
	/** Unique in the program, so the app can tell what you usually do here. */
	key: z.string(),
	options: z.array(Option).min(1),
	/** First-time weight guess as a fraction of the main lift's max. */
	pct: z.number(),
	sets: z.number().int().positive(),
	/** Rep range, [fewest, most]. */
	reps: z.tuple([z.number().int(), z.number().int()]),
	/** Reps left in reserve, [fewest, most]. Shown as RPE, which is 10 minus this. */
	reserve: z.tuple([z.number(), z.number()]),
});
const Program = z.object({
	id: z.string(),
	name: z.string(),
	rounds: z.array(
		z.object({
			name: z.string(),
			/** A recovery week: half the second lift and accessory work, lighter, and easier. */
			light: z.boolean().default(false),
			/** Finds your maxes: work up set by set, as many as it takes, to one hard set. `sets` is the usual ramp. */
			test: z.boolean().default(false),
			sets: z.array(
				z.object({
					/** Weight as a fraction of your max. */
					pct: z.number(),
					reps: z.number().int(),
					/** All-out: as many reps as possible, with `reps` the least to aim for. */
					amrap: z.boolean(),
				}),
			),
		}),
	),
	days: z.array(z.object({ lift: Lift, name: z.string(), secondary: Slot, extras: z.array(Slot) })),
});
const Maxes = z.object({ squat: z.number(), bench: z.number(), deadlift: z.number(), press: z.number() });

const Cycle = z.object({
	id: z.string(),
	/** A copy, so program updates never change a cycle that's under way. */
	program: Program,
	unit: Unit,
	maxes: Maxes,
	startedAt: z.number(),
	endedAt: z.number().nullable(),
	updatedAt: z.number(),
});
const Session = z.object({
	id: z.string(),
	cycleId: z.string(),
	round: z.number().int(),
	day: z.number().int(),
	/** Which exercise is on screen, as the `ex` of its sets. */
	focus: z.number().int(),
	/** You skipped this workout. The cycle moves on, and there are no sets. */
	passed: z.boolean(),
	startedAt: z.number(),
	endedAt: z.number().nullable(),
	updatedAt: z.number(),
});
const SetLog = z.object({
	id: z.string(),
	sessionId: z.string(),
	/** Which exercise of the session this belongs to, counting from 0. The main lift is always 0. */
	ex: z.number().int(),
	/** Which set of that exercise, counting from 0. */
	idx: z.number().int(),
	kind: z.enum(["main", "secondary", "extra"]),
	/** The program slot's key. For the main lift, the lift. */
	slot: z.string(),
	/** What you did, by name. */
	exercise: z.string(),
	unit: Unit,
	/** What the program asked for. `weight` and `reps` start the same and become what you did. */
	planWeight: z.number(),
	planReps: z.number().int(),
	planRepsMax: z.number().int(),
	amrap: z.boolean(),
	weight: z.number().min(0),
	reps: z.number().int().min(0),
	/** How hard it felt, 1 to 10, if you said. */
	rpe: z.number().min(1).max(10).nullable().default(null),
	/** Planned rest after this set, and what you actually took. */
	restSec: z.number(),
	restedSec: z.number().nullable().default(null),
	status: z.enum(["pending", "done", "skipped"]),
	doneAt: z.number().nullable(),
	updatedAt: z.number(),
});
const Walk = z.object({
	id: z.string(),
	unit: z.enum(["mi", "km"]),
	startedAt: z.number(),
	endedAt: z.number().nullable(),
	pausedAt: z.number().nullable(),
	/** Time spent in pauses that are over. */
	pausedMs: z.number(),
	meters: z.number(),
	/** Time spent actually walking, without standing around. */
	movingMs: z.number(),
	/** Moving time when each full mile or kilometer was done. */
	splits: z.array(z.number()),
	/** Where you went, as compact text. See `route.ts`. */
	route: z.string(),
	/** The last place that counted, and what's needed to tell when you stopped walking. Null once the walk ends. */
	last: z
		.object({
			lat: z.number(),
			lon: z.number(),
			at: z.number(),
			/** The walk as it was when you were last really walking, to go back to if you forgot to finish. */
			mark: z
				.object({
					at: z.number(),
					meters: z.number(),
					movingMs: z.number(),
					/** How many splits there were, and how long the route text was. */
					splits: z.number(),
					route: z.number(),
				})
				.optional(),
			/** How far you'd gone at times in the last half hour, as [at, meters]. */
			log: z.array(z.tuple([z.number(), z.number()])).optional(),
			/** Points in a row at driving speed. */
			fast: z.number().optional(),
		})
		.nullable(),
	updatedAt: z.number(),
});
const Cardio = z.object({
	/** Health Connect's own id, so the same workout never comes in twice. */
	id: z.string(),
	kind: z.enum(["ride", "walk", "run", "row"]),
	title: z.string(),
	startedAt: z.number(),
	endedAt: z.number(),
	meters: z.number().nullable(),
	calories: z.number().nullable(),
	heartRate: z.number().nullable(),
	/** You removed it. Kept, so it isn't brought in again. */
	hidden: z.boolean(),
	updatedAt: z.number(),
});
const Settings = z.object({
	unit: Unit,
	bar: z.number().min(0),
	restMain: z.number(),
	restSecondary: z.number(),
	restExtra: z.number(),
});
const Rest = z.object({ endsAt: z.number(), total: z.number(), setId: z.string() });

export const Data = z.object({
	settings: Settings,
	rest: Rest.nullable(),
	cycles: z.record(z.string(), Cycle),
	sessions: z.record(z.string(), Session),
	sets: z.record(z.string(), SetLog),
	walks: z.record(z.string(), Walk).default({}),
	cardio: z.record(z.string(), Cardio).default({}),
});

export type Unit = z.infer<typeof Unit>;
export type Lift = z.infer<typeof Lift>;
export type Slot = z.infer<typeof Slot>;
export type Program = z.infer<typeof Program>;
export type Maxes = z.infer<typeof Maxes>;
export type Cycle = z.infer<typeof Cycle>;
export type Session = z.infer<typeof Session>;
export type SetLog = z.infer<typeof SetLog>;
export type Walk = z.infer<typeof Walk>;
export type Cardio = z.infer<typeof Cardio>;
export type Settings = z.infer<typeof Settings>;
export type Rest = z.infer<typeof Rest>;
export type Data = z.infer<typeof Data>;

export const defaultSettings = (unit: Unit): Settings => ({
	unit,
	bar: unit === "lb" ? 45 : 20,
	restMain: 180,
	restSecondary: 120,
	restExtra: 90,
});
export const emptyData = (): Data => ({
	settings: defaultSettings("lb"),
	rest: null,
	cycles: {},
	sessions: {},
	sets: {},
	walks: {},
	cardio: {},
});

/** Your own training, or a separate place to try things. Each has its own data. */
export type Profile = "mine" | "test";
