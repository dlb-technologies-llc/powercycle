import { findSlot, isFindingMaxes, isLightRound, slotSetCount } from "./cycle";
import { newId, putSets, sessionSets } from "./records";
import { mainRestSec } from "./rest";
import { focusExercise } from "./session";
import { preferredExercise, suggestSet } from "./suggestions";
import type { Cycle, Data, Session, SetLog, Slot } from "./types";
import { percentOf } from "./weights";

// What goes into a session: building it, adding an accessory, swapping an exercise.

export const newSession = (cycle: Cycle, round: number, day: number, now: number): Session => ({
	id: newId(),
	cycleId: cycle.id,
	round,
	day,
	focus: 0,
	passed: false,
	startedAt: now,
	endedAt: null,
	updatedAt: now,
});

type SetPlan = Pick<
	SetLog,
	"ex" | "idx" | "kind" | "slot" | "exercise" | "weight" | "reps" | "planReps" | "planRepsMax" | "amrap" | "restSec"
>;
/** A set still to do, filled in with its plan. */
const newSet = (cycle: Cycle, session: Session, plan: SetPlan, now: number): SetLog => ({
	...plan,
	id: newId(),
	sessionId: session.id,
	unit: cycle.unit,
	planWeight: plan.weight,
	rpe: null,
	restedSec: null,
	status: "pending",
	doneAt: null,
	updatedAt: now,
});

function mainSets(d: Data, cycle: Cycle, session: Session, now: number): SetLog[] {
	const day = cycle.program.days[session.day];
	const sets = cycle.program.rounds[session.round]?.sets;
	if (!day || !sets) return [];
	// You can't lift less than the bar.
	const bar = d.settings.unit === cycle.unit ? d.settings.bar : 0;
	// A ramp starts with one set and grows from what you lift.
	const planned = isFindingMaxes(cycle, session.round) ? sets.slice(0, 1) : sets;
	return planned.map(({ pct, reps, amrap }, idx) =>
		newSet(
			cycle,
			session,
			{
				ex: 0,
				idx,
				kind: "main",
				slot: day.lift,
				exercise: day.name,
				weight: Math.max(bar, percentOf(cycle.maxes[day.lift], pct, cycle.unit)),
				reps,
				planReps: reps,
				planRepsMax: reps,
				amrap,
				restSec: mainRestSec(d.settings, pct),
			},
			now,
		),
	);
}

type SlotChoice = { kind: "secondary" | "extra"; ex: number; exercise?: string };
function slotSets(d: Data, cycle: Cycle, session: Session, slot: Slot, choice: SlotChoice, now: number): SetLog[] {
	const day = cycle.program.days[session.day];
	if (!day) return [];
	const { kind, ex, exercise = preferredExercise(d, slot) } = choice;
	const light = isLightRound(cycle, session.round);
	const { weight, reps } = suggestSet(d, cycle, day.lift, slot, exercise, light);
	const [planReps, planRepsMax] = slot.reps;
	const restSec = kind === "secondary" ? d.settings.restSecondary : d.settings.restExtra;
	const plan = { ex, kind, slot: slot.key, exercise, weight, reps, planReps, planRepsMax, amrap: false, restSec };
	return Array.from({ length: slotSetCount(slot, kind, light) }, (_, idx) =>
		newSet(cycle, session, { ...plan, idx }, now),
	);
}

export interface SessionChoices {
	/** Which second lift, by name. */
	secondary?: string;
	/** Keys of the accessories to include. */
	extras?: string[];
}
/** Builds a session: main lift, second lift, then any accessories you picked. */
export function buildSession(
	d: Data,
	cycle: Cycle,
	round: number,
	day: number,
	now: number,
	choices: SessionChoices = {},
) {
	const session = newSession(cycle, round, day, now);
	const plan = cycle.program.days[day];
	if (!plan || !cycle.program.rounds[round]) return { session, sets: [] };
	const secondary: SlotChoice = { kind: "secondary", ex: 1, exercise: choices.secondary };
	const extras = plan.extras.filter((x) => choices.extras?.includes(x.key));
	return {
		session,
		sets: [
			...mainSets(d, cycle, session, now),
			...slotSets(d, cycle, session, plan.secondary, secondary, now),
			...extras.flatMap((x, i) => slotSets(d, cycle, session, x, { kind: "extra", ex: 2 + i }, now)),
		],
	};
}

export function addExtra(d: Data, sessionId: string, slotKey: string, now: number): Data {
	const session = d.sessions[sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const slot = cycle?.program.days[session?.day ?? -1]?.extras.find((x) => x.key === slotKey);
	if (!session || !cycle || !slot) return d;
	const ex = (sessionSets(d, sessionId).at(-1)?.ex ?? -1) + 1;
	const sets = slotSets(d, cycle, session, slot, { kind: "extra", ex }, now);
	return focusExercise(putSets(d, sets), sessionId, ex, now);
}

/** Swaps an exercise. Sets already done stay recorded under the old one. */
export function swapExercise(d: Data, sessionId: string, ex: number, exercise: string, now: number): Data {
	const session = d.sessions[sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const day = cycle?.program.days[session?.day ?? -1];
	const pending = sessionSets(d, sessionId).filter((s) => s.ex === ex && s.status === "pending");
	const slot = pending[0] && findSlot(cycle, session, pending[0].slot);
	if (!session || !cycle || !day || !slot) return d;
	const { weight, reps } = suggestSet(d, cycle, day.lift, slot, exercise, isLightRound(cycle, session.round));
	return putSets(
		d,
		pending.map((s) => ({ ...s, exercise, planWeight: weight, weight, reps, updatedAt: now })),
	);
}
