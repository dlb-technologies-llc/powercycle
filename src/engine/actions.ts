import { percentOf } from "./maths";
import {
	AWAY,
	activeCycle,
	currentSet,
	isLight,
	isRamp,
	isTest,
	preferredExercise,
	prefill,
	rampNext,
	setCount,
	setsOf,
	slotOf,
} from "./query";
import type { Cycle, Data, Maxes, Program, Session, SetLog, Settings, Slot, Unit } from "./types";
import { defaultSettings } from "./types";

// Every action takes the data and returns new data. Unchanged records keep their identity,
// which is how storage knows what to write and how undo works.

export const newId = () =>
	`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;

const putSets = (d: Data, sets: SetLog[]): Data =>
	sets.length ? { ...d, sets: { ...d.sets, ...Object.fromEntries(sets.map((s) => [s.id, s])) } } : d;
const putSession = (d: Data, s: Session): Data => ({ ...d, sessions: { ...d.sessions, [s.id]: s } });

export function startCycle(d: Data, program: Program, unit: Unit, maxes: Maxes, now: number): Data {
	const ended = activeCycle(d) ? endCycle(d, now) : d;
	const cycle: Cycle = { id: newId(), program, unit, maxes, startedAt: now, endedAt: null, updatedAt: now };
	return { ...ended, settings: defaultSettings(unit), cycles: { ...ended.cycles, [cycle.id]: cycle } };
}

export function endCycle(d: Data, now: number): Data {
	let next = d;
	for (const s of Object.values(d.sessions)) if (s.endedAt === null) next = finishSession(next, s.id, now);
	const c = activeCycle(next);
	return c ? { ...next, cycles: { ...next.cycles, [c.id]: { ...c, endedAt: now, updatedAt: now } } } : next;
}

const slotSets = (
	d: Data,
	cycle: Cycle,
	session: Session,
	slot: Slot,
	kind: "secondary" | "extra",
	ex: number,
	restSec: number,
	now: number,
	exercise = preferredExercise(d, slot),
): SetLog[] => {
	const day = cycle.program.days[session.day];
	if (!day) return [];
	const light = isLight(cycle, session.round);
	const fill = prefill(d, cycle, day.lift, slot, exercise, light);
	return Array.from({ length: setCount(slot, kind, light) }, (_, idx) => ({
		id: newId(),
		sessionId: session.id,
		ex,
		idx,
		kind,
		slot: slot.key,
		exercise,
		unit: cycle.unit,
		planWeight: fill.weight,
		planReps: slot.reps[0],
		planRepsMax: slot.reps[1],
		amrap: false,
		weight: fill.weight,
		reps: fill.reps,
		restSec,
		rpe: null,
		restedSec: null,
		status: "pending",
		doneAt: null,
		updatedAt: now,
	}));
};

/** Builds a workout: main lift, second lift, then any accessories you picked. */
export interface Choices {
	/** Which second lift, by name. */
	secondary?: string;
	/** Accessory slots to include. */
	extras?: string[];
}
export function planSession(d: Data, cycle: Cycle, round: number, day: number, now: number, choices: Choices = {}) {
	const session: Session = {
		id: newId(),
		cycleId: cycle.id,
		round,
		day,
		focus: 0,
		passed: false,
		startedAt: now,
		endedAt: null,
		updatedAt: now,
	};
	const plan = cycle.program.days[day];
	const sets = cycle.program.rounds[round]?.sets;
	if (!plan || !sets) return { session, sets: [] };
	// A ramp starts with one set and grows from what you lift.
	const main: SetLog[] = (isTest(cycle, round) ? sets.slice(0, 1) : sets).map((s, idx) => {
		// You can't lift less than the bar.
		const bar = d.settings.unit === cycle.unit ? d.settings.bar : 0;
		const weight = Math.max(bar, percentOf(cycle.maxes[plan.lift], s.pct, cycle.unit));
		return {
			id: newId(),
			sessionId: session.id,
			ex: 0,
			idx,
			kind: "main",
			slot: plan.lift,
			exercise: plan.name,
			unit: cycle.unit,
			planWeight: weight,
			planReps: s.reps,
			planRepsMax: s.reps,
			amrap: s.amrap,
			weight,
			reps: s.reps,
			// Light sets don't need a full rest.
			restSec: s.pct < 0.7 ? Math.min(60, d.settings.restMain) : d.settings.restMain,
			rpe: null,
			restedSec: null,
			status: "pending",
			doneAt: null,
			updatedAt: now,
		};
	});
	const secondary = slotSets(
		d,
		cycle,
		session,
		plan.secondary,
		"secondary",
		1,
		d.settings.restSecondary,
		now,
		choices.secondary,
	);
	const extras = plan.extras
		.filter((x) => choices.extras?.includes(x.key))
		.flatMap((x, i) => slotSets(d, cycle, session, x, "extra", 2 + i, d.settings.restExtra, now));
	return { session, sets: [...main, ...secondary, ...extras] };
}

export function startSession(d: Data, round: number, day: number, now: number, choices: Choices = {}): Data {
	const cycle = activeCycle(d);
	if (!cycle || Object.values(d.sessions).some((s) => s.endedAt === null)) return d;
	const { session, sets } = planSession(d, cycle, round, day, now, choices);
	return putSets(putSession({ ...d, rest: null }, session), sets);
}

export function passWorkout(d: Data, round: number, day: number, now: number): Data {
	const cycle = activeCycle(d);
	if (!cycle) return d;
	return putSession(d, {
		id: newId(),
		cycleId: cycle.id,
		round,
		day,
		focus: 0,
		passed: true,
		startedAt: now,
		endedAt: now,
		updatedAt: now,
	});
}

/** Keep the screen on whatever comes next. */
const refocus = (d: Data, sessionId: string, now: number): Data => {
	const session = d.sessions[sessionId];
	if (!session) return d;
	const next = currentSet(d, session);
	return next && next.ex !== session.focus ? putSession(d, { ...session, focus: next.ex, updatedAt: now }) : d;
};

/** Rest lasts until you start the next set, and records what you took. If you left and came back, that wasn't rest. */
export function endRest(d: Data, now: number): Data {
	const s = d.rest && d.sets[d.rest.setId];
	if (!s) return d;
	const took = Math.max(0, now - (s.doneAt ?? now));
	if (took > AWAY) return { ...d, rest: null };
	return { ...putSets(d, [{ ...s, restedSec: Math.round(took / 1000), updatedAt: now }]), rest: null };
}

/** While finding a max there's always one more set, until you say the last one was your top set. */
const addRampSet = (d: Data, s: SetLog, now: number): Data => {
	const session = d.sessions[s.sessionId];
	const cycle = session && d.cycles[session.cycleId];
	if (!session || !cycle || !isRamp(d, s)) return d;
	const { weight, reps } = rampNext(cycle, session.round, s);
	const idx = s.idx + 1;
	const pct = cycle.program.rounds[session.round]?.sets[idx]?.pct ?? 1;
	const fresh = { id: newId(), idx, weight, reps, planWeight: weight, planReps: reps, planRepsMax: reps };
	const restSec = pct < 0.7 ? Math.min(60, d.settings.restMain) : d.settings.restMain;
	return putSets(d, [
		{ ...s, ...fresh, restSec, rpe: null, restedSec: null, status: "pending", doneAt: null, updatedAt: now },
	]);
};

export function completeSet(d: Data, setId: string, now: number): Data {
	const s = d.sets[setId];
	if (s?.status !== "pending") return d;
	const next = refocus(
		addRampSet(putSets(endRest(d, now), [{ ...s, status: "done", doneAt: now, updatedAt: now }]), s, now),
		s.sessionId,
		now,
	);
	const session = next.sessions[s.sessionId];
	const more = session && currentSet(next, session);
	return { ...next, rest: more ? { endsAt: now + s.restSec * 1000, total: s.restSec, setId } : null };
}

/** Record what you actually did. Outside the main lift, your latest weight and reps carry to the sets after it. */
export function editSet(
	d: Data,
	setId: string,
	change: { weight?: number; reps?: number; rpe?: number | null },
	now: number,
): Data {
	const s = d.sets[setId];
	if (!s) return d;
	const next = { ...s, ...change, updatedAt: now };
	const after = setsOf(d, s.sessionId).filter((x) => x.ex === s.ex && x.exercise === s.exercise && x.idx > s.idx);
	const { rpe: _, ...load } = change;
	const carries = s.kind !== "main" && Object.keys(load).length > 0 && after.every((x) => x.status !== "done");
	const rest = carries ? after.filter((x) => x.status === "pending") : [];
	const session = d.sessions[s.sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const up = after[0];
	if (session && cycle && isRamp(d, s) && s.status === "done" && after.length === 1 && up?.status === "pending") {
		const { weight, reps } = rampNext(cycle, session.round, next);
		return putSets(d, [next, { ...up, weight, reps, planWeight: weight, updatedAt: now }]);
	}
	return putSets(d, [next, ...rest.map((x) => ({ ...x, ...load, updatedAt: now }))]);
}

/** Correct the record after the fact, e.g. a set marked done by mistake. */
export function setStatus(d: Data, setId: string, status: "done" | "skipped", now: number): Data {
	const s = d.sets[setId];
	if (!s) return d;
	const doneAt = status === "done" ? (s.doneAt ?? d.sessions[s.sessionId]?.endedAt ?? now) : null;
	return refocus(putSets(d, [{ ...s, status, doneAt, updatedAt: now }]), s.sessionId, now);
}

const skip = (d: Data, sets: SetLog[], now: number): Data => {
	const pending = sets.filter((s) => s.status === "pending");
	// The next set of a ramp was only an offer, so stopping there isn't skipping anything.
	const offered = pending.filter((s) => s.idx > 0 && isRamp(d, s)).map((s) => s.id);
	const kept = Object.fromEntries(Object.entries(d.sets).filter(([id]) => !offered.includes(id)));
	return putSets(
		offered.length ? { ...d, sets: kept } : d,
		pending.filter((s) => !offered.includes(s.id)).map((s) => ({ ...s, status: "skipped" as const, updatedAt: now })),
	);
};

export function skipSet(d: Data, setId: string, now: number): Data {
	const s = d.sets[setId];
	return s ? refocus(skip(d, [s], now), s.sessionId, now) : d;
}
export function skipExercise(d: Data, sessionId: string, ex: number, now: number): Data {
	return refocus(
		skip(
			d,
			setsOf(d, sessionId).filter((s) => s.ex === ex),
			now,
		),
		sessionId,
		now,
	);
}
/** Your last ramp set was the top one. The rest of the workout now uses the max it points to. */
export function finishRamp(d: Data, sessionId: string, now: number): Data {
	const session = d.sessions[sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const day = cycle?.program.days[session?.day ?? -1];
	if (!session || !cycle || !day) return d;
	const next = skipExercise(d, sessionId, 0, now);
	const refilled = setsOf(next, sessionId).flatMap((s) => {
		const slot = slotOf(cycle, session, s.slot);
		if (s.status !== "pending" || !slot) return [];
		const { weight, reps } = prefill(next, cycle, day.lift, slot, s.exercise, isLight(cycle, session.round));
		return [{ ...s, weight, reps, planWeight: weight, updatedAt: now }];
	});
	return putSets(next, refilled);
}
export function skipRemaining(d: Data, sessionId: string, now: number): Data {
	return { ...skip(d, setsOf(d, sessionId), now), rest: null };
}
export function focusExercise(d: Data, sessionId: string, ex: number, now: number): Data {
	const s = d.sessions[sessionId];
	return s ? putSession(d, { ...s, focus: ex, updatedAt: now }) : d;
}

export function addExtra(d: Data, sessionId: string, slotKey: string, now: number): Data {
	const session = d.sessions[sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const slot = cycle?.program.days[session?.day ?? -1]?.extras.find((x) => x.key === slotKey);
	if (!session || !cycle || !slot) return d;
	const ex = Math.max(-1, ...setsOf(d, sessionId).map((s) => s.ex)) + 1;
	const sets = slotSets(d, cycle, session, slot, "extra", ex, d.settings.restExtra, now);
	return focusExercise(putSets(d, sets), sessionId, ex, now);
}

/** Swap an exercise. Sets already done stay recorded under the old one. */
export function swapExercise(d: Data, sessionId: string, ex: number, exercise: string, now: number): Data {
	const session = d.sessions[sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const day = cycle?.program.days[session?.day ?? -1];
	const sets = setsOf(d, sessionId).filter((s) => s.ex === ex && s.status === "pending");
	const slot = day && [day.secondary, ...day.extras].find((x) => x.key === sets[0]?.slot);
	if (!cycle || !slot || !day) return d;
	const fill = prefill(d, cycle, day.lift, slot, exercise, isLight(cycle, session?.round ?? 0));
	return putSets(
		d,
		sets.map((s) => ({
			...s,
			exercise,
			planWeight: fill.weight,
			weight: fill.weight,
			reps: fill.reps,
			updatedAt: now,
		})),
	);
}

export function deleteSession(d: Data, sessionId: string): Data {
	const { [sessionId]: _, ...sessions } = d.sessions;
	const sets = Object.fromEntries(Object.entries(d.sets).filter(([, s]) => s.sessionId !== sessionId));
	return { ...d, sessions, sets };
}

/** Ends a workout. Whatever's left is recorded as skipped; a workout with nothing done isn't kept. */
export function finishSession(d: Data, sessionId: string, now: number): Data {
	const session = d.sessions[sessionId];
	if (!session) return d;
	if (!setsOf(d, sessionId).some((s) => s.status === "done")) return { ...deleteSession(d, sessionId), rest: null };
	return putSession(skipRemaining(d, sessionId, now), { ...session, endedAt: now, updatedAt: now });
}

const HOUR = 3_600_000;
/** A training day runs until 4 am, so a late session stays in one piece. */
const trainingDay = (at: number) => new Date(at - 4 * HOUR).toDateString();
/**
 * Leave and come back whenever you like: the workout waits at your next set for the rest of the day.
 * On a new day it closes, dated when you last did something.
 */
export function closeStale(d: Data, now: number): Data {
	const rested = d.rest && d.sets[d.rest.setId];
	let next = rested && now - (rested.doneAt ?? now) > AWAY ? endRest(d, now) : d;
	for (const session of Object.values(d.sessions)) {
		if (session.endedAt !== null) continue;
		const sets = setsOf(d, session.id);
		const last = Math.max(session.startedAt, ...sets.map((s) => s.doneAt ?? 0));
		const over = sets.some((s) => s.status === "pending")
			? now - last > 4 * HOUR && trainingDay(now) !== trainingDay(last)
			: now - last > 2 * HOUR;
		if (over) next = finishSession(next, session.id, last);
	}
	return next;
}

export const changeSettings = (d: Data, s: Partial<Settings>): Data => ({ ...d, settings: { ...d.settings, ...s } });

/** Reverses one action (before → after) while keeping anything else you've changed since. */
export function revert(d: Data, before: Data, after: Data): Data {
	const back = <T>(now: Record<string, T>, was: Record<string, T>, then: Record<string, T>) => {
		const out = { ...now };
		for (const id of new Set([...Object.keys(was), ...Object.keys(then)])) {
			const old = was[id];
			if (old === then[id]) continue;
			if (old === undefined) delete out[id];
			else out[id] = old;
		}
		return out;
	};
	return {
		...d,
		rest: before.rest,
		sessions: back(d.sessions, before.sessions, after.sessions),
		sets: back(d.sets, before.sets, after.sets),
	};
}
