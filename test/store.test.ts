import { Database } from "bun:sqlite";
import { expect, mock, test } from "bun:test";
import { startCycle } from "../src/engine/start-finish";
import { addPoints, startWalk } from "../src/engine/walk";
import { prime } from "../src/programs/prime";

const files = new Map<string, Database>();
const file = (name: string) => {
	const found = files.get(name) ?? new Database(":memory:");
	files.set(name, found);
	return found;
};
const remembered = new Map<string, string>();
let isStorageFull = false;
const alerts: string[] = [];
mock.module("expo-sqlite", () => ({
	openDatabaseSync: (name: string) => ({
		execSync: (sql: string) => file(name).run(sql),
		runSync: (sql: string, params: (string | number | null)[]) =>
			file(name)
				.query(sql)
				.run(...params),
		getAllSync: (sql: string) => file(name).query(sql).all(),
		withTransactionSync: (work: () => void) => file(name).transaction(work)(),
	}),
}));
mock.module("expo-sqlite/kv-store", () => ({
	default: {
		getItemSync: (key: string) => remembered.get(key) ?? null,
		setItemSync: (key: string, value: string) => {
			if (isStorageFull) throw new Error("full");
			remembered.set(key, value);
		},
	},
}));
mock.module("../src/device/notifications", () => ({
	syncRestAlert: () => {},
	showWalkEndedAlert: (walk: { id: string }) => alerts.push(walk.id),
}));
mock.module("../src/device/walk-tracking", () => ({ onWalkPoints: () => {}, syncWalkTracking: () => {} }));

const cyclesIn = (name: string) => file(name).query("SELECT id FROM cycle").all().length;

test("a profile switch that fails keeps saving to your own training", async () => {
	const store = await import("../src/store");
	store.openStore();
	store.switchProfile("test");
	store.switchProfile("mine");
	const before = cyclesIn("powercycle-test.db");
	isStorageFull = true;
	expect(store.switchProfile("test")).toBe(false);
	isStorageFull = false;
	expect(store.getProfile()).toBe("mine");
	store.act((d, now) => startCycle(d, prime, "lb", { squat: 300, bench: 200, deadlift: 400, press: 100 }, now));
	expect(cyclesIn("powercycle.db")).toBe(1);
	expect(cyclesIn("powercycle-test.db")).toBe(before);
});

test("a walk forgotten while the app was closed is finished when it opens, and you're told", async () => {
	const store = await import("../src/store");
	const start = Date.now() - 5 * 3_600_000;
	store.act((d) => startWalk(d, start));
	const points = Array.from({ length: 300 }, (_, i) => ({
		lat: 40 + (i * 4) / 111_000,
		lon: -75,
		at: start + (i + 1) * 3000,
		accuracy: 5,
		speed: 1.3,
	}));
	store.act((d) => addPoints(d, points));
	expect(alerts).toEqual([]);
	store.openStore();
	expect(alerts).toEqual(Object.keys(store.getData().walks));
});
