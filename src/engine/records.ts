import type { Data, Session, SetLog, Settings } from "./types";

// Reading and changing records. Every action takes the data and returns new data. Unchanged records
// keep their identity, which is how storage knows what to write and how undo works.

export const newId = () =>
	`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;

export const putSets = (d: Data, sets: SetLog[]): Data =>
	sets.length ? { ...d, sets: { ...d.sets, ...Object.fromEntries(sets.map((s) => [s.id, s])) } } : d;
export const putSession = (d: Data, session: Session): Data => ({
	...d,
	sessions: { ...d.sessions, [session.id]: session },
});
export const changeSettings = (d: Data, change: Partial<Settings>): Data => ({
	...d,
	settings: { ...d.settings, ...change },
});

// Every screen asks for a session's sets many times over, so they're sorted out once for each version of the data.
const setsBySession = new WeakMap<Data["sets"], Map<string, SetLog[]>>();
function groupSets(sets: Data["sets"]) {
	const known = setsBySession.get(sets);
	if (known) return known;
	const groups = new Map<string, SetLog[]>();
	for (const s of Object.values(sets)) {
		const group = groups.get(s.sessionId);
		if (group) group.push(s);
		else groups.set(s.sessionId, [s]);
	}
	for (const group of groups.values()) group.sort((a, b) => a.ex - b.ex || a.idx - b.idx);
	setsBySession.set(sets, groups);
	return groups;
}
/** A session's sets, in the order you do them. */
export const sessionSets = (d: Data, sessionId: string): readonly SetLog[] => groupSets(d.sets).get(sessionId) ?? [];
