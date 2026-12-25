import { useSyncExternalStore } from "react";
import { closeStale, revert } from "./engine/actions";
import { type Data, defaultSettings } from "./engine/types";
import { syncRestAlert } from "./rest-alert";
import { openData, saveData } from "./storage/driver";

let data: Data;
let error: string | null = null;
let undos: { before: Data; after: Data }[] = [];
const listeners = new Set<() => void>();
const emit = () => {
	for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => void listeners.delete(l);
};
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function open() {
	data = openData();
	// Rest and bar defaults come from the app, not from saved settings.
	commit(closeStale({ ...data, settings: defaultSettings(data.settings.unit) }, Date.now()));
}

/** Saves first, then shows it. If saving fails, the screen stays put and says so. */
function commit(next: Data): boolean {
	if (next === data) return true;
	const prev = data;
	try {
		saveData(prev, next);
	} catch (e) {
		error = `That didn't save, so nothing was changed. ${message(e)}`;
		emit();
		return false;
	}
	data = next;
	error = null;
	if (prev.rest !== next.rest) syncRestAlert(next);
	emit();
	return true;
}

type Action = (d: Data, now: number) => Data;
export const act = (action: Action) => commit(action(data, Date.now()));
/** Like `act`, but Undo can reverse it. */
export function actUndoable(action: Action) {
	const before = data;
	const saved = act(action);
	if (saved && data !== before) {
		undos = [...undos.slice(-49), { before, after: data }];
		emit();
	}
	return saved;
}
export function undo() {
	const last = undos.at(-1);
	if (last && commit(revert(data, last.before, last.after))) {
		undos = undos.slice(0, -1);
		emit();
	}
}
/** Undo only reaches back within the current workout. */
export const clearUndo = () => {
	undos = [];
	emit();
};
export const dismissError = () => {
	error = null;
	emit();
};
export const getData = () => data;
export const useData = () => useSyncExternalStore(subscribe, getData, getData);
export const useCanUndo = () =>
	useSyncExternalStore(
		subscribe,
		() => undos.length > 0,
		() => false,
	);
export const useError = () =>
	useSyncExternalStore(
		subscribe,
		() => error,
		() => null,
	);
