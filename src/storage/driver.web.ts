import { sampleData } from "../engine/sample";
import { Data, emptyData } from "../engine/types";

// The web version is a preview, so browser storage is enough.
// Add ?sample to the address to look around with sample data. It's kept apart from your own.
const sample = new URLSearchParams(globalThis.location?.search).has("sample");
const KEY = sample ? "powercycle-sample-2" : "powercycle";

export const openData = (): Data => {
	const raw = localStorage.getItem(KEY);
	if (raw) return Data.parse(JSON.parse(raw));
	return sample ? sampleData(Date.now()) : emptyData();
};
export const saveData = (_prev: Data, next: Data) => localStorage.setItem(KEY, JSON.stringify(next));
