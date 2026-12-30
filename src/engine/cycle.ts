import { sessionSets } from "./records";
import type { Cycle, Data, Program, Session, Slot } from "./types";

// Where you are in a cycle, and what its program asks for.

export const activeCycle = (d: Data) => Object.values(d.cycles).find((c) => c.endedAt === null) ?? null;
export const lastCycle = (d: Data) =>
	Object.values(d.cycles).reduce<Cycle | null>((a, c) => (!a || c.startedAt > a.startedAt ? c : a), null);

/** One workout of the program. */
export interface CyclePosition {
	round: number;
	day: number;
}
export type WorkoutStatus = "done" | "skipped" | "open";
/** A workout counts once you've done any main lift set, or chosen to skip it. */
export function workoutStatus(d: Data, cycle: Cycle, round: number, day: number): WorkoutStatus {
	const past = Object.values(d.sessions).filter(
		(s) => s.cycleId === cycle.id && s.round === round && s.day === day && s.endedAt !== null,
	);
	if (past.some((session) => sessionSets(d, session.id).some((s) => s.kind === "main" && s.status === "done")))
		return "done";
	return past.some((s) => s.passed) ? "skipped" : "open";
}
/** The first workout that's still open, or null when the cycle is complete. */
export function nextWorkout(d: Data, cycle: Cycle): CyclePosition | null {
	for (let round = 0; round < cycle.program.rounds.length; round++)
		for (let day = 0; day < cycle.program.days.length; day++)
			if (workoutStatus(d, cycle, round, day) === "open") return { round, day };
	return null;
}

export const isLightRound = (cycle: Cycle | undefined, round: number) => !!cycle?.program.rounds[round]?.light;
/** Whether this round is for finding your maxes rather than training from them. */
export const isFindingMaxes = (cycle: Cycle | undefined, round: number) => !!cycle?.program.rounds[round]?.test;

/** What a round asks of you, in plain words. Worked out from its sets, so it fits any program. */
export function roundGoal(sets: Program["rounds"][number]["sets"]) {
	const last = sets.at(-1);
	const reps = `${last?.reps} ${last?.reps === 1 ? "rep" : "reps"}`;
	const light = Math.max(0, ...sets.map((s) => s.pct)) < 0.75;
	return light
		? { short: "Light", long: "lighter weights, so you recover" }
		: { short: reps, long: last?.reps === 1 ? "work up to one heavy rep" : `heavy sets of ${last?.reps}` };
}

/** The second lift or accessory a set belongs to. The main lift has no slot. */
export const findSlot = (cycle: Cycle | undefined, session: Session | undefined, key: string) => {
	const day = session && cycle?.program.days[session.day];
	return day && [day.secondary, ...day.extras].find((x) => x.key === key);
};
const MAX_EXTRA_SETS = 3;
/** How many sets a slot gets. A light week halves them. */
export function slotSetCount(slot: Slot, kind: "secondary" | "extra", light: boolean) {
	const full = kind === "extra" ? Math.min(slot.sets, MAX_EXTRA_SETS) : slot.sets;
	return light ? Math.ceil(full / 2) : full;
}
/** The RPE to aim for: [easiest, hardest]. */
export const targetRpe = (slot: Slot, light: boolean): [number, number] => {
	const [hardest, easiest] = slot.reserve.map((left) => 10 - left - (light ? 2 : 0));
	return [easiest ?? 0, hardest ?? 0];
};
