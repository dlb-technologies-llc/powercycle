import { convert, estimateMax, increment, percentOf, roundTo } from "./maths";
import { type Cycle, type Data, LIFTS, type Lift, type Program, type Session, type SetLog, type Slot } from "./types";

export const activeCycle = (d: Data) => Object.values(d.cycles).find((c) => c.endedAt === null) ?? null;
export const lastCycle = (d: Data) =>
	Object.values(d.cycles).reduce<Cycle | null>((a, c) => (!a || c.startedAt > a.startedAt ? c : a), null);
export const activeSession = (d: Data) => Object.values(d.sessions).find((s) => s.endedAt === null) ?? null;

export const setsOf = (d: Data, sessionId: string) =>
	Object.values(d.sets)
		.filter((s) => s.sessionId === sessionId)
		.sort((a, b) => a.ex - b.ex || a.idx - b.idx);

export interface Exercise {
	ex: number;
	name: string;
	kind: SetLog["kind"];
	slot: string;
	sets: SetLog[];
	/** A ramp with no set number of sets. */
	open: boolean;
}
export function exercisesOf(d: Data, sessionId: string): Exercise[] {
	const out: Exercise[] = [];
	for (const s of setsOf(d, sessionId)) {
		let e = out.find((x) => x.ex === s.ex);
		if (!e) {
			e = { ex: s.ex, name: s.exercise, kind: s.kind, slot: s.slot, sets: [], open: isRamp(d, s) };
			out.push(e);
		}
		e.sets.push(s);
		e.name = s.exercise; // after a mid-exercise swap, show the newest
	}
	return out;
}

/** The set to do now: next in the exercise on screen, otherwise next in the workout. */
export function currentSet(d: Data, session: Session): SetLog | null {
	const pending = setsOf(d, session.id).filter((s) => s.status === "pending");
	return pending.find((s) => s.ex === session.focus) ?? pending[0] ?? null;
}

/** A gap longer than this means you left and came back. It isn't rest. */
export const AWAY = 20 * 60_000;
/** Time spent training, from the first tap to the last set, without the time you were away. */
export function trainingMs(session: Session, sets: SetLog[]) {
	const times = [session.startedAt, ...sets.flatMap((s) => s.doneAt ?? [])].sort((x, y) => x - y);
	return times.reduce((sum, t, i) => {
		const gap = t - (times[i - 1] ?? t);
		return gap > AWAY ? sum : sum + gap;
	}, 0);
}

export type SlotState = "done" | "passed" | "open";
/** A workout counts once you've done any main lift set, or chosen to move past it. */
export function workoutState(d: Data, cycle: Cycle, round: number, day: number): SlotState {
	const past = Object.values(d.sessions).filter(
		(s) => s.cycleId === cycle.id && s.round === round && s.day === day && s.endedAt !== null,
	);
	const ids = new Set(past.map((s) => s.id));
	if (Object.values(d.sets).some((s) => ids.has(s.sessionId) && s.kind === "main" && s.status === "done"))
		return "done";
	return past.some((s) => s.passed) ? "passed" : "open";
}
export function nextWorkout(d: Data, cycle: Cycle) {
	for (let round = 0; round < cycle.program.rounds.length; round++)
		for (let day = 0; day < cycle.program.days.length; day++)
			if (workoutState(d, cycle, round, day) === "open") return { round, day };
	return null;
}

export const isTest = (cycle: Cycle | undefined, round: number) => !!cycle?.program.rounds[round]?.test;
/** A main lift set in a workout that's finding your max. */
export const isRamp = (d: Data, s: SetLog) => {
	const session = d.sessions[s.sessionId];
	return s.kind === "main" && !!session && isTest(d.cycles[session.cycleId], session.round);
};
/** What a set says your max is, counting the reps you had left. With no RPE, it assumes you had none. */
export const maxFrom = (s: SetLog) =>
	roundTo(estimateMax(s.weight, s.reps + (s.rpe === null ? 0 : Math.floor(10 - s.rpe))), increment(s.unit));
/** Your heaviest set while finding a max. Estimates are unreliable above 10 reps, so those don't count. */
export function topSet(d: Data, cycle: Cycle, lift: Lift): SetLog | null {
	return (
		Object.values(d.sets)
			.filter((s) => {
				const session = d.sessions[s.sessionId];
				return (
					s.status === "done" &&
					s.reps >= 1 &&
					s.reps <= 10 &&
					session?.cycleId === cycle.id &&
					cycle.program.days[session.day]?.lift === lift &&
					isRamp(d, s)
				);
			})
			.sort((a, b) => b.weight - a.weight || maxFrom(b) - maxFrom(a))[0] ?? null
	);
}
/** The max to work from: the one you just tested, or the one the cycle started with. */
const workingMax = (d: Data, cycle: Cycle, lift: Lift) => {
	const top = topSet(d, cycle, lift);
	return top ? maxFrom(top) : cycle.maxes[lift];
};
export const TOP_RPE: [number, number] = [8, 9];
/** The next set of a ramp, scaled from what you just lifted. Once a set is hard, only the smallest jump. */
export function rampNext(cycle: Cycle, round: number, last: SetLog) {
	const ramp = cycle.program.rounds[round]?.sets ?? [];
	const [from, to] = [ramp[last.idx], ramp[last.idx + 1]];
	const step = increment(last.unit);
	const hard = last.rpe !== null && last.rpe >= TOP_RPE[0];
	const grow = from && to && !hard ? to.pct / from.pct : 1;
	return {
		weight: Math.max(last.weight + step, roundTo(last.weight * grow, step)),
		reps: (to ?? ramp.at(-1))?.reps ?? 3,
	};
}

export const isLight = (cycle: Cycle | undefined, round: number) => !!cycle?.program.rounds[round]?.light;
const EXTRA_SETS = 3;
export function setCount(slot: Slot, kind: "secondary" | "extra", light: boolean) {
	const full = kind === "extra" ? Math.min(slot.sets, EXTRA_SETS) : slot.sets;
	return light ? Math.ceil(full / 2) : full;
}
/** The RPE to aim for: [easiest, hardest]. */
export const targetRpe = (slot: Slot, light: boolean): [number, number] => {
	const [hardest, easiest] = slot.reserve.map((left) => 10 - left - (light ? 2 : 0));
	return [easiest ?? 0, hardest ?? 0];
};
export const slotOf = (cycle: Cycle | undefined, session: Session | undefined, key: string) => {
	const day = session && cycle?.program.days[session.day];
	return day && [day.secondary, ...day.extras].find((x) => x.key === key);
};
const LIGHTER = 0.85;

export interface Prefill {
	weight: number;
	reps: number;
	why: "guess" | "last" | "up" | "light";
	/** Your last set of it, to go by. */
	last: SetLog | null;
}
/**
 * Weight and reps for a lift the program sets by effort: what you used last time, or one step up
 * once you've done the top of the rep range on every set. RPE is recorded, never used to change your weight.
 */
export function prefill(d: Data, cycle: Cycle, lift: Lift, slot: Slot, exercise: string, light = false): Prefill {
	const done = Object.values(d.sets)
		.filter((s) => {
			if (s.exercise !== exercise || s.status !== "done") return false;
			const session = d.sessions[s.sessionId];
			return !session || !isLight(d.cycles[session.cycleId], session.round); // light weeks don't set the pace
		})
		.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0) || b.idx - a.idx);
	const latest = done[0];
	const lighten = (p: Prefill): Prefill =>
		light ? { weight: percentOf(p.weight, LIGHTER, cycle.unit), reps: slot.reps[0], why: "light", last: p.last } : p;
	if (!latest) {
		const pct = slot.options.find((o) => o.name === exercise)?.pct ?? slot.pct;
		return lighten({
			weight: percentOf(workingMax(d, cycle, lift), pct, cycle.unit),
			reps: slot.reps[0],
			why: "guess",
			last: null,
		});
	}
	const weight = convert(latest.weight, latest.unit, cycle.unit);
	const then = done.filter((s) => s.sessionId === latest.sessionId);
	const topped = then.length >= 3 && then.every((s) => s.weight === latest.weight && s.reps >= slot.reps[1]);
	if (topped && weight > 0)
		return lighten({ weight: weight + increment(cycle.unit), reps: slot.reps[0], why: "up", last: latest });
	return lighten({ weight, reps: then.at(-1)?.reps ?? slot.reps[0], why: "last", last: latest });
}

/** The exercise you last used in this slot, or the program's first choice. */
export function preferredExercise(d: Data, slot: Slot): string {
	let best: SetLog | null = null;
	for (const s of Object.values(d.sets))
		if (s.slot === slot.key && s.status === "done" && (!best || (s.doneAt ?? 0) > (best.doneAt ?? 0))) best = s;
	return best?.exercise ?? slot.options[0]?.name ?? "";
}

export interface MaxSuggestion {
	current: number;
	suggested: number;
	/** The set it came from; null when there was nothing to go on. */
	from: SetLog | null;
}
const MAX_RAISE = 1.05;
/**
 * From your all-out sets of up to 10 reps (estimates get unreliable above that). A raise comes from the
 * heaviest one, the closest thing to a real max, and is at most 5% a cycle. It only goes down when even
 * your best effort was more than 5% under.
 */
export function suggestMaxes(d: Data, cycle: Cycle): Record<Lift, MaxSuggestion> {
	const step = increment(cycle.unit);
	const est = (s: SetLog) => estimateMax(s.weight, s.reps);
	const one = (lift: Lift): MaxSuggestion => {
		const current = cycle.maxes[lift];
		if (cycle.program.rounds.some((r) => r.test)) {
			const top = topSet(d, cycle, lift);
			return { current, suggested: top ? maxFrom(top) : current, from: top };
		}
		const tries = Object.values(d.sets).filter((s) => {
			const session = d.sessions[s.sessionId];
			return (
				s.status === "done" &&
				s.amrap &&
				s.reps >= 1 &&
				s.reps <= 10 &&
				session?.cycleId === cycle.id &&
				cycle.program.days[session.day]?.lift === lift
			);
		});
		const heaviest = [...tries].sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
		const best = [...tries].sort((a, b) => est(b) - est(a))[0];
		if (!heaviest || !best) return { current, suggested: current, from: null };
		const raised = Math.min(roundTo(est(heaviest), step), Math.max(current + step, roundTo(current * MAX_RAISE, step)));
		if (raised > current) return { current, suggested: raised, from: heaviest };
		if (est(best) < current * 0.95) return { current, suggested: roundTo(est(best), step), from: best };
		return { current, suggested: current, from: heaviest };
	};
	return Object.fromEntries(LIFTS.map((l) => [l, one(l)])) as Record<Lift, MaxSuggestion>;
}

/** What a round asks of you, in plain words. Worked out from its sets, so it fits any program. */
export function roundGoal(sets: Program["rounds"][number]["sets"]) {
	const last = sets.at(-1);
	const reps = `${last?.reps} ${last?.reps === 1 ? "rep" : "reps"}`;
	const light = Math.max(0, ...sets.map((s) => s.pct)) < 0.75;
	return light
		? { short: "Light", long: "lighter weights, so you recover" }
		: { short: reps, long: last?.reps === 1 ? "work up to one heavy rep" : `heavy sets of ${last?.reps}` };
}

/** Accessories you did the last time you trained this lift, so today starts from there. */
export function usualExtras(d: Data, cycle: Cycle, day: number): string[] {
	const plan = cycle.program.days[day];
	const last = Object.values(d.sessions)
		.filter((s) => s.endedAt !== null && !s.passed && d.cycles[s.cycleId]?.program.days[s.day]?.lift === plan?.lift)
		.reduce<Session | null>((a, s) => (!a || s.startedAt > a.startedAt ? s : a), null);
	if (!plan || !last) return [];
	const did = new Set(
		setsOf(d, last.id)
			.filter((s) => s.kind === "extra" && s.status === "done")
			.map((s) => s.slot),
	);
	return plan.extras.filter((x) => did.has(x.key)).map((x) => x.key);
}
