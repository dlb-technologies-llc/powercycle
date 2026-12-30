import { isRampSet } from "./maxes";
import { putSession, sessionSets } from "./records";
import type { Data, Session, SetLog } from "./types";

// What's in a session, and which set comes next.

export const activeSession = (d: Data) => Object.values(d.sessions).find((s) => s.endedAt === null) ?? null;

export interface Exercise {
	/** Its place in the session, the same as `ex` on its sets. */
	ex: number;
	name: string;
	kind: SetLog["kind"];
	slot: string;
	sets: SetLog[];
	/** It has no set number of sets: it goes on until you name your top set. */
	isRamp: boolean;
}
export function sessionExercises(d: Data, sessionId: string): Exercise[] {
	const exercises = new Map<number, Exercise>();
	for (const s of sessionSets(d, sessionId)) {
		const known = exercises.get(s.ex);
		if (known) {
			known.sets.push(s);
			known.name = s.exercise; // after a mid-exercise swap, show the newest
		} else
			exercises.set(s.ex, {
				ex: s.ex,
				name: s.exercise,
				kind: s.kind,
				slot: s.slot,
				sets: [s],
				isRamp: isRampSet(d, s),
			});
	}
	return [...exercises.values()];
}

/** The set to do now: next in the exercise on screen, otherwise next in the workout. */
export function currentSet(d: Data, session: Session): SetLog | null {
	const pending = sessionSets(d, session.id).filter((s) => s.status === "pending");
	return pending.find((s) => s.ex === session.focus) ?? pending[0] ?? null;
}

export function focusExercise(d: Data, sessionId: string, ex: number, now: number): Data {
	const session = d.sessions[sessionId];
	return session ? putSession(d, { ...session, focus: ex, updatedAt: now }) : d;
}
/** Keeps the screen on whatever comes next. */
export function focusCurrentSet(d: Data, sessionId: string, now: number): Data {
	const session = d.sessions[sessionId];
	const next = session && currentSet(d, session);
	return next && next.ex !== session.focus ? focusExercise(d, sessionId, next.ex, now) : d;
}

export function deleteSession(d: Data, sessionId: string): Data {
	const { [sessionId]: _, ...sessions } = d.sessions;
	const sets = Object.fromEntries(Object.entries(d.sets).filter(([, s]) => s.sessionId !== sessionId));
	return { ...d, sessions, sets };
}
