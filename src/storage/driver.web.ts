import { Data, emptyData, type Profile } from "../engine/types";

// The web version is a preview, so browser storage is enough.
const FILE: Record<Profile, string> = { mine: "powercycle", test: "powercycle-test" };
const KEY = "powercycle-profile";
let file = FILE.mine;

export const openData = (profile: Profile): Data => {
	const raw = localStorage.getItem(FILE[profile]);
	const data = raw ? Data.parse(JSON.parse(raw)) : emptyData();
	file = FILE[profile];
	return data;
};
export const saveData = (_prev: Data, next: Data) => localStorage.setItem(file, JSON.stringify(next));
/** Add ?sample to the address to start in the test profile. */
export const lastProfile = (): Profile =>
	new URLSearchParams(globalThis.location?.search).has("sample") || localStorage.getItem(KEY) === "test"
		? "test"
		: "mine";
export const rememberProfile = (profile: Profile) => localStorage.setItem(KEY, profile);
