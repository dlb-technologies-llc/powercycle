import { Data, emptyData } from "../engine/types";

// The web version is a demo and preview, so browser storage is enough.
const KEY = "powercycle";

export const openData = (): Data => {
	const raw = localStorage.getItem(KEY);
	return raw ? Data.parse(JSON.parse(raw)) : emptyData();
};
export const saveData = (_prev: Data, next: Data) => localStorage.setItem(KEY, JSON.stringify(next));
