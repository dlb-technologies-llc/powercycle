import { expect, mock, test } from "bun:test";
import { startCycle, startSession } from "../src/engine/start-finish";
import { emptyData } from "../src/engine/types";
import { prime } from "../src/programs/prime";

for (const m of ["expo-document-picker", "expo-file-system", "expo-sharing"])
	mock.module(m, () => ({ File: class {}, Paths: {} }));
const { parseBackup } = await import("../src/device/backup");

test("a backup restores exactly, and bad files are refused", () => {
	const d = startSession(
		startCycle(emptyData(), prime, "lb", { squat: 315, bench: 225, deadlift: 405, press: 135 }, 1),
		0,
		0,
		2,
	);
	const file = { app: "powercycle", format: 1, data: d };
	expect(parseBackup(JSON.stringify(file))).toEqual(d);
	expect(() => parseBackup("hello")).toThrow("isn't a PowerCycle backup");
	expect(() => parseBackup(JSON.stringify({ ...file, format: 2 }))).toThrow("different version");
	expect(() => parseBackup(JSON.stringify({ ...file, data: { ...d, sets: { x: {} } } }))).toThrow("damaged");
});
