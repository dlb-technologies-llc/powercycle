import { useSyncExternalStore } from "react";
import { showWalkEndedAlert, syncRestAlert } from "./device/notifications";
import { onWalkPoints, syncWalkTracking } from "./device/walk-tracking";
import { sampleData } from "./engine/sample";
import { closeStaleSessions } from "./engine/start-finish";
import { type Data, defaultSettings, type Profile } from "./engine/types";
import { revert } from "./engine/undo";
import { activeWalk, addPoints, closeStaleWalk } from "./engine/walk";
import { lastProfile, openData, rememberProfile, saveData } from "./storage/driver";

let data: Data;
let profile: Profile = "mine";
let error: string | null = null;
/** Each change that can be undone, oldest first. */
let undoSteps: { before: Data; after: Data }[] = [];
const MOST_UNDO_STEPS = 50;
const listeners = new Set<() => void>();
const notify = () => {
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => void listeners.delete(listener);
};
/** Says something went wrong, without changing anything else. */
const showError = (text: string) => {
	error = text;
	notify();
};
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Closes any workout or walk you left behind. */
export const closeStale = (d: Data, now: number) => closeStaleWalk(closeStaleSessions(d, now), now);

/** Reads a profile's data and works on it from now on. Throws if it can't be opened, leaving everything as it was. */
function loadProfile(next: Profile) {
	data = openData(next);
	profile = next;
	undoSteps = [];
	// Rest and bar defaults come from the app, not from saved settings.
	commit(closeStale({ ...data, settings: defaultSettings(data.settings.unit) }, Date.now()));
	if (next === "test" && !Object.keys(data.cycles).length) commit(sampleData(Date.now()));
}
/** Opens the profile you used last. Call it once, before anything is shown. */
export function openStore() {
	const last = lastProfile();
	try {
		loadProfile(last);
	} catch (e) {
		if (last === "mine") throw e;
		loadProfile("mine"); // a broken test profile must never lock you out of your own training
	}
	syncWalk();
}
/** Swaps to the other profile's data. If it can't be opened, you stay where you are. */
export function switchProfile(next: Profile): boolean {
	if (activeWalk(data)) {
		showError("Finish your walk first, so it's saved in the right place.");
		return false;
	}
	try {
		loadProfile(next);
		rememberProfile(next);
	} catch (e) {
		showError(`The other profile couldn't be opened. ${errorText(e)}`);
		return false;
	}
	syncRestAlert(data);
	notify();
	return true;
}

/** Saves first, then shows it. If saving fails, the screen stays put and says so. */
function commit(next: Data): boolean {
	if (next === data) return true;
	const prev = data;
	try {
		saveData(prev, next);
	} catch (e) {
		showError(`That didn't save, so nothing was changed. ${errorText(e)}`);
		return false;
	}
	data = next;
	error = null;
	if (prev.rest !== next.rest) syncRestAlert(next);
	if (prev.walks !== next.walks) syncWalk();
	notify();
	return true;
}

const syncWalk = () => {
	const walk = activeWalk(data);
	syncWalkTracking(!!walk && walk.pausedAt === null, (e) => {
		showError(`Your walk isn't being measured. ${errorText(e)}`);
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
/** Makes a change and saves it. Returns whether it saved. */
export const act = (action: Action) => commit(action(data, Date.now()));
/** Like `act`, but Undo can reverse it. */
export function actUndoable(action: Action) {
	const before = data;
	const saved = act(action);
	if (saved && data !== before) {
		undoSteps = [...undoSteps.slice(1 - MOST_UNDO_STEPS), { before, after: data }];
		notify();
	}
	return saved;
}
export function undo() {
	const step = undoSteps.at(-1);
	if (step && commit(revert(data, step.before, step.after))) {
		undoSteps = undoSteps.slice(0, -1);
		notify();
	}
}
/** Undo only reaches back within the current workout. */
export const clearUndo = () => {
	undoSteps = [];
	notify();
};
export const dismissError = () => {
	error = null;
	notify();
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
		() => undoSteps.length > 0,
		() => false,
	);
export const useError = () =>
	useSyncExternalStore(
		subscribe,
		() => error,
		() => null,
	);
