import { prime } from "../programs/prime";
import { saveCardio } from "./cardio";
import { activeCycle } from "./cycle";
import { suggestMaxes } from "./maxes";
import { activeSession, currentSet } from "./session";
import { completeSet, editSet, skipExercise } from "./sets";
import { finishSession, startCycle, startSession } from "./start-finish";
import { type Data, emptyData, type Maxes, type SetLog } from "./types";
import { addPoints, finishWalk, startWalk } from "./walk";
import type { GpsPoint } from "./walk-points";

const DAY = 86_400_000;
const FIRST_WEIGHT: Record<string, number> = {
	"Pause squat": 185,
	"Incline bench press": 115,
	"Romanian deadlift": 205,
	"Front raise": 20,
	"Leg press": 230,
};
type Chance = (probability: number) => boolean;

/** A believable training history: one finished cycle and half of the next, built by doing the workouts. */
export function sampleData(now: number): Data {
	// The same every time, so tests and screenshots don't change.
	let seed = 7;
	const chance: Chance = (probability) => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647 < probability;
	};
	const maxes = { squat: 315, bench: 225, deadlift: 385, press: 140 };
	let d = trainCycle(emptyData(), maxes, now - 62 * DAY, 16, chance);
	const finished = activeCycle(d);
	if (finished) {
		const { squat, bench, deadlift, press } = suggestMaxes(d, finished);
		const newMaxes = {
			squat: squat.suggested,
			bench: bench.suggested,
			deadlift: deadlift.suggested,
			press: press.suggested,
		};
		d = trainCycle(d, newMaxes, now - 21 * DAY, 8, chance);
	}
	d = walkPark(d, now - 12 * DAY, 0.8);
	d = walkPark(d, now - 5 * DAY, 1.4);
	return saveCardio(d, [ride(now, 3, 30, "30 min Low Impact Ride"), ride(now, 10, 20, "20 min Recovery Ride")]);
}

function trainCycle(d: Data, maxes: Maxes, start: number, workouts: number, chance: Chance): Data {
	let next = startCycle(d, prime, "lb", maxes, start);
	for (let i = 0; i < workouts; i++)
		next = train(next, Math.floor(i / 4), i % 4, start + Math.round(i * 2.4) * DAY, chance);
	return next;
}

function train(before: Data, round: number, day: number, start: number, chance: Chance): Data {
	const extras = prime.days[day]?.extras.slice(0, chance(0.5) ? 1 : 0).map((x) => x.key);
	let d = startSession(before, round, day, start, { extras });
	let time = start;
	for (;;) {
		const session = activeSession(d);
		const set = session && currentSet(d, session);
		if (!session) return d;
		if (!set) return finishSession(d, session.id, time);
		// Runs out of time now and then, like anyone.
		if (set.kind !== "main" && set.idx === 2 && chance(0.4)) {
			d = skipExercise(d, session.id, set.ex, time);
			continue;
		}
		d = logSet(completeSet(d, set.id, time), set, time, chance);
		time += (set.restSec + set.reps * 4 + (chance(0.3) ? 35 : 4)) * 1000;
	}
}

/** What you'd correct after a set: extra reps when going all out, a real first weight, and an RPE. */
function logSet(before: Data, set: SetLog, time: number, chance: Chance): Data {
	if (set.kind === "main")
		return set.amrap ? editSet(before, set.id, { reps: set.planReps + (chance(0.6) ? 1 : 0) }, time) : before;
	let d = before;
	const weight = FIRST_WEIGHT[set.exercise];
	const isKnown = Object.values(d.sets).some(
		(s) => s.exercise === set.exercise && s.sessionId !== set.sessionId && s.status === "done",
	);
	if (!isKnown && set.idx === 0 && weight) d = editSet(d, set.id, { weight, reps: set.planReps + 2 }, time);
	if (chance(0.7)) d = editSet(d, set.id, { rpe: chance(0.6) ? 8 : chance(0.5) ? 7 : 9 }, time);
	return d;
}

function walkPark(d: Data, start: number, laps: number): Data {
	const seconds = laps * 1850;
	return finishWalk(addPoints(startWalk(d, start), parkLoop(start, seconds, laps)), start + seconds * 1000);
}
/** Laps around the reservoir in Central Park. */
const parkLoop = (start: number, seconds: number, laps: number): GpsPoint[] =>
	Array.from({ length: Math.floor(seconds / 8) + 1 }, (_, i) => {
		const angle = ((i * 8) / seconds) * laps * 2 * Math.PI;
		return {
			lat: 40.78555 + 0.00305 * Math.sin(angle),
			lon: -73.9626 + 0.0046 * Math.cos(angle),
			at: start + i * 8000,
			accuracy: 5,
			speed: 1.3,
		};
	});

const ride = (now: number, daysAgo: number, minutes: number, title: string) => ({
	id: `sample-ride-${daysAgo}`,
	kind: "ride" as const,
	title,
	startedAt: now - daysAgo * DAY,
	endedAt: now - daysAgo * DAY + minutes * 60_000,
	meters: null,
	calories: minutes * 11,
	heartRate: 138,
	updatedAt: now,
});
