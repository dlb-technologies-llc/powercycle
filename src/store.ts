import { useSyncExternalStore } from "react";
import { showWalkEndedAlert, syncRestAlert } from "./device/notifications";
import { onWalkPoints, syncWalkTracking } from "./device/walk-tracking";
import { closeStale, revert } from "./engine/actions";
import { sampleData } from "./engine/sample";
import { type Data, defaultSettings, type Profile } from "./engine/types";
import { activeWalk, addPoints, closeStaleWalk } from "./engine/walk";
import { lastProfile, openData, rememberProfile, saveData } from "./storage/driver";

let data: Data;
let profile: Profile = "mine";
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

/** Closes anything you walked away from. */
export const tidy = (d: Data, now: number) => closeStaleWalk(closeStale(d, now), now);

function use(next: Profile) {
	data = openData(next);
	profile = next;
	undos = [];
	// Rest and bar defaults come from the app, not from saved settings.
	commit(tidy({ ...data, settings: defaultSettings(data.settings.unit) }, Date.now()));
	if (next === "test" && !Object.keys(data.cycles).length) commit(sampleData(Date.now()));
}
export function open() {
	const last = lastProfile();
	try {
		use(last);
	} catch (e) {
		if (last === "mine") throw e;
		use("mine"); // a broken test profile must never lock you out of your own training
	}
	syncWalk();
}
/** Swaps to the other profile's data. If it can't be opened, you stay where you are. */
export function switchProfile(next: Profile): boolean {
	if (activeWalk(data)) {
		error = "Finish your walk first, so it's saved in the right place.";
		emit();
		return false;
	}
	try {
		use(next);
		rememberProfile(next);
	} catch (e) {
		error = `The other profile couldn't be opened. ${message(e)}`;
		emit();
		return false;
	}
	syncRestAlert(data);
	emit();
	return true;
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
	if (prev.walks !== next.walks) syncWalk();
	emit();
	return true;
}

const syncWalk = () => {
	const walk = activeWalk(data);
	syncWalkTracking(!!walk && walk.pausedAt === null, (e) => {
		error = `Your walk isn't being measured. ${message(e)}`;
		emit();
	});
};
// Points arrive here even with the screen off.
onWalkPoints((points) => {
	if (!data) return;
	const id = activeWalk(data)?.id;
	act((d) => addPoints(d, points));
	const walk = id ? data.walks[id] : undefined;
	if (walk && walk.endedAt !== null) showWalkEndedAlert(walk);
});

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
export const getProfile = () => profile;
export const useData = () => useSyncExternalStore(subscribe, getData, getData);
export const useProfile = () =>
	useSyncExternalStore(
		subscribe,
		() => profile,
		() => profile,
	);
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
