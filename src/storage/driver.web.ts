import { Data, emptyData, type Profile } from "../engine/types";

// The web version is a preview, so browser storage is enough.
const FILE: Record<Profile, string> = { mine: "powercycle", test: "powercycle-test" };
const KEY = "powercycle-profile";
let file = FILE.mine;

/** Reads a profile. Saving stays where it was until you call `saveHere`, so a switch can't stop halfway. */
export const openData = (profile: Profile): { data: Data; saveHere: () => void } => {
	const raw = localStorage.getItem(FILE[profile]);
	const data = raw ? Data.parse(JSON.parse(raw)) : emptyData();
	return {
		data,
		saveHere: () => {
			file = FILE[profile];
		},
	};
};
export const saveData = (_prev: Data, next: Data) => localStorage.setItem(file, JSON.stringify(next));
/** Add ?sample to the address to start in the test profile. */
export const lastProfile = (): Profile =>
	new URLSearchParams(globalThis.location?.search).has("sample") || localStorage.getItem(KEY) === "test"
		? "test"
		: "mine";
export const rememberProfile = (profile: Profile) => localStorage.setItem(KEY, profile);
