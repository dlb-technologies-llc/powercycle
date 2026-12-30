import type { Data } from "./types";

/** Reverses one action (before → after) while keeping anything else you've changed since. */
export const revert = (d: Data, before: Data, after: Data): Data => ({
	...d,
	rest: before.rest,
	sessions: revertRecords(d.sessions, before.sessions, after.sessions),
	sets: revertRecords(d.sets, before.sets, after.sets),
});
function revertRecords<T>(now: Record<string, T>, before: Record<string, T>, after: Record<string, T>) {
	const reverted = { ...now };
	for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
		const old = before[id];
		if (old === after[id]) continue;
		if (old === undefined) delete reverted[id];
		else reverted[id] = old;
	}
	return reverted;
}
