import { isLightRound } from "./cycle";
import { workingMax } from "./maxes";
import { sessionSets } from "./records";
import type { Cycle, Data, Lift, Session, SetLog, Slot } from "./types";
import { convertWeight, percentOf, weightStep } from "./weights";

// What the second lift and accessories start from today, going by what you did last time.

/** The exercise you last used in this slot, or the program's first choice. */
export function preferredExercise(d: Data, slot: Slot): string {
	let latest: SetLog | null = null;
	for (const s of Object.values(d.sets))
		if (s.slot === slot.key && s.status === "done" && (!latest || (s.doneAt ?? 0) > (latest.doneAt ?? 0))) latest = s;
	return latest?.exercise ?? slot.options[0]?.name ?? "";
}

/** Keys of the accessories you did the last time you trained this lift. */
export function usualExtras(d: Data, cycle: Cycle, day: number): string[] {
	const plan = cycle.program.days[day];
	const last = Object.values(d.sessions)
		.filter((s) => s.endedAt !== null && !s.passed && d.cycles[s.cycleId]?.program.days[s.day]?.lift === plan?.lift)
		.reduce<Session | null>((a, s) => (!a || s.startedAt > a.startedAt ? s : a), null);
	if (!plan || !last) return [];
	const did = new Set(
		sessionSets(d, last.id)
			.filter((s) => s.kind === "extra" && s.status === "done")
			.map((s) => s.slot),
	);
	return plan.extras.filter((x) => did.has(x.key)).map((x) => x.key);
}

export interface SetSuggestion {
	weight: number;
	reps: number;
	/** A first-time guess from your max, the same as last time, one step up, or lighter for a light week. */
	why: "guess" | "last" | "up" | "light";
	/** Your last set of it, to go by. */
	last: SetLog | null;
}
const LIGHT_WEEK = 0.85;
/**
 * Weight and reps for a lift the program sets by effort: what you used last time, or one step up
 * once you've done the top of the rep range on every set. RPE is recorded, never used to change your weight.
 */
export function suggestSet(
	d: Data,
	cycle: Cycle,
	lift: Lift,
	slot: Slot,
	exercise: string,
	light = false,
): SetSuggestion {
	const usual = suggestUsualSet(d, cycle, lift, slot, exercise);
	return light
		? { weight: percentOf(usual.weight, LIGHT_WEEK, cycle.unit), reps: slot.reps[0], why: "light", last: usual.last }
		: usual;
}
function suggestUsualSet(d: Data, cycle: Cycle, lift: Lift, slot: Slot, exercise: string): SetSuggestion {
	const [fewest, most] = slot.reps;
	const lastSets = lastSetsOf(d, exercise);
	const last = lastSets[0];
	if (!last) {
		const pct = slot.options.find((option) => option.name === exercise)?.pct ?? slot.pct;
		return { weight: percentOf(workingMax(d, cycle, lift), pct, cycle.unit), reps: fewest, why: "guess", last: null };
	}
	const weight = convertWeight(last.weight, last.unit, cycle.unit);
	const hitEveryRep = lastSets.length >= 3 && lastSets.every((s) => s.weight === last.weight && s.reps >= most);
	if (hitEveryRep && weight > 0) return { weight: weight + weightStep(cycle.unit), reps: fewest, why: "up", last };
	return { weight, reps: lastSets.at(-1)?.reps ?? fewest, why: "last", last };
}
/** The sets you did the last time you did an exercise, latest first. Light weeks don't set the pace. */
function lastSetsOf(d: Data, exercise: string): SetLog[] {
	const done = Object.values(d.sets)
		.filter((s) => {
			if (s.exercise !== exercise || s.status !== "done") return false;
			const session = d.sessions[s.sessionId];
			return !session || !isLightRound(d.cycles[session.cycleId], session.round);
		})
		.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || b.idx - a.idx);
	return done.filter((s) => s.sessionId === done[0]?.sessionId);
}
