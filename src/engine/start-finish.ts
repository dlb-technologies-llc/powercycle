import { buildSession, newSession, type SessionChoices } from "./build-session";
import { activeCycle } from "./cycle";
import { newId, putSession, putSets, sessionSets } from "./records";
import { dropStaleRest } from "./rest";
import { activeSession, deleteSession } from "./session";
import { skipRemaining } from "./sets";
import { type Cycle, type Data, defaultSettings, type Maxes, type Program, type Unit } from "./types";

// Starting and finishing cycles and sessions, including ones you walked away from.

export function startCycle(d: Data, program: Program, unit: Unit, maxes: Maxes, now: number): Data {
	const ended = activeCycle(d) ? endCycle(d, now) : d;
	const cycle: Cycle = { id: newId(), program, unit, maxes, startedAt: now, endedAt: null, updatedAt: now };
	return { ...ended, settings: defaultSettings(unit), cycles: { ...ended.cycles, [cycle.id]: cycle } };
}
export function endCycle(d: Data, now: number): Data {
	let next = d;
	for (const s of Object.values(d.sessions)) if (s.endedAt === null) next = finishSession(next, s.id, now);
	const cycle = activeCycle(next);
	return cycle ? { ...next, cycles: { ...next.cycles, [cycle.id]: { ...cycle, endedAt: now, updatedAt: now } } } : next;
}

export function startSession(d: Data, round: number, day: number, now: number, choices: SessionChoices = {}): Data {
	const cycle = activeCycle(d);
	if (!cycle || activeSession(d)) return d;
	const { session, sets } = buildSession(d, cycle, round, day, now, choices);
	return putSets(putSession({ ...d, rest: null }, session), sets);
}
/** Moves the cycle past a workout without doing it. */
export function skipWorkout(d: Data, round: number, day: number, now: number): Data {
	const cycle = activeCycle(d);
	return cycle ? putSession(d, { ...newSession(cycle, round, day, now), passed: true, endedAt: now }) : d;
}
/** Ends a session. Whatever's left is recorded as skipped; one with nothing done isn't kept. */
export function finishSession(d: Data, sessionId: string, now: number): Data {
	const session = d.sessions[sessionId];
	if (!session) return d;
	if (!sessionSets(d, sessionId).some((s) => s.status === "done"))
		return { ...deleteSession(d, sessionId), rest: null };
	return putSession(skipRemaining(d, sessionId, now), { ...session, endedAt: now, updatedAt: now });
}

const HOUR = 3_600_000;
/** A training day runs until 4 am, so a late session stays in one piece. */
const trainingDay = (at: number) => new Date(at - 4 * HOUR).toDateString();
/**
 * Leave and come back whenever you like: the workout waits at your next set for the rest of the day.
 * On a new day it closes, dated when you last did something. With every set done, it closes after two hours.
 */
export function closeStaleSessions(d: Data, now: number): Data {
	let next = dropStaleRest(d, now);
	for (const session of Object.values(d.sessions)) {
		if (session.endedAt !== null) continue;
		const sets = sessionSets(d, session.id);
		const lastActive = Math.max(session.startedAt, ...sets.map((s) => s.doneAt ?? 0));
		const isStale = sets.some((s) => s.status === "pending")
			? now - lastActive > 4 * HOUR && trainingDay(now) !== trainingDay(lastActive)
			: now - lastActive > 2 * HOUR;
		if (isStale) next = finishSession(next, session.id, lastActive);
	}
	return next;
}
