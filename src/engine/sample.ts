import { prime } from "../programs/prime";
import * as a from "./actions";
import { activeCycle, activeSession, currentSet, suggestMaxes } from "./query";
import { type Data, emptyData, type Maxes } from "./types";

const DAY = 86_400_000;

/** A believable training history: one finished cycle and half of the next, built by doing the workouts. */
export function sampleData(now: number): Data {
	let d = emptyData();
	let seed = 7;
	const chance = (p: number) => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647 < p;
	};
	const train = (round: number, day: number, start: number) => {
		let t = start;
		const extras = prime.days[day]?.extras.slice(0, chance(0.5) ? 1 : 0).map((x) => x.key);
		d = a.startSession(d, round, day, t, { extras });
		const firstGuess: Record<string, number> = {
			"Pause squat": 185,
			"Incline bench press": 115,
			"Romanian deadlift": 205,
			"Front raise": 20,
			"Leg press": 230,
		};
		for (;;) {
			const session = activeSession(d);
			const set = session && currentSet(d, session);
			if (!session || !set) break;
			// Runs out of time now and then, like anyone.
			if (set.kind !== "main" && set.idx === 2 && chance(0.4)) {
				d = a.skipExercise(d, session.id, set.ex, t);
				continue;
			}
			d = a.completeSet(d, set.id, t);
			if (set.amrap) d = a.editSet(d, set.id, { reps: set.planReps + (chance(0.6) ? 1 : 0) }, t);
			if (set.kind !== "main") {
				const weight = firstGuess[set.exercise];
				const known = Object.values(d.sets).some(
					(s) => s.exercise === set.exercise && s.sessionId !== session.id && s.status === "done",
				);
				if (!known && set.idx === 0 && weight) d = a.editSet(d, set.id, { weight, reps: set.planReps + 2 }, t);
			}
			if (set.kind !== "main" && chance(0.7))
				d = a.editSet(d, set.id, { rpe: chance(0.6) ? 8 : chance(0.5) ? 7 : 9 }, t);
			t += (set.restSec + set.reps * 4 + (chance(0.3) ? 35 : 4)) * 1000;
		}
		const session = activeSession(d);
		if (session) d = a.finishSession(d, session.id, t);
	};
	const cycle = (maxes: Maxes, start: number, workouts: number) => {
		d = a.startCycle(d, prime, "lb", maxes, start);
		for (let i = 0; i < workouts; i++) train(Math.floor(i / 4), i % 4, start + Math.round(i * 2.4) * DAY);
	};
	cycle({ squat: 315, bench: 225, deadlift: 385, press: 140 }, now - 62 * DAY, 16);
	const done = activeCycle(d);
	if (done) {
		const m = suggestMaxes(d, done);
		cycle(
			{ squat: m.squat.suggested, bench: m.bench.suggested, deadlift: m.deadlift.suggested, press: m.press.suggested },
			now - 21 * DAY,
			8,
		);
	}
	return d;
}
