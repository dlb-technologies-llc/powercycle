import { Database } from "bun:sqlite";
import { expect, mock, test } from "bun:test";
import { activeWalk, startWalk } from "../src/engine/walk";

type Task = (event: { data: { locations: object[] }; error: null }) => Promise<void>;
const tasks = new Map<string, Task>();
mock.module("expo-task-manager", () => ({ defineTask: (name: string, task: Task) => tasks.set(name, task) }));
mock.module("expo-location", () => ({
	Accuracy: {},
	ActivityType: {},
	hasStartedLocationUpdatesAsync: async () => true,
	stopLocationUpdatesAsync: async () => {},
}));
mock.module("expo-notifications", () => ({
	cancelScheduledNotificationAsync: async () => {},
	dismissNotificationAsync: async () => {},
}));
mock.module("react-native", () => ({ Platform: { OS: "android" } }));
mock.module("expo-sqlite/kv-store", () => ({ default: { getItemSync: () => null } }));
mock.module("expo-sqlite", () => ({
	openDatabaseSync: () => {
		const sqlite = new Database(":memory:");
		return {
			execSync: (sql: string) => sqlite.run(sql),
			runSync: (sql: string, params: (string | number | null)[]) => sqlite.query(sql).run(...params),
			getAllSync: (sql: string) => sqlite.query(sql).all(),
			withTransactionSync: (work: () => void) => sqlite.transaction(work)(),
		};
	},
}));

test("Android can start the app with no screen, and the walk still gets its points", async () => {
	const store = await import("../src/store");
	const walkTask = tasks.get("walk") ?? expect.unreachable();
	store.openStore();
	store.act(startWalk);
	const coords = { latitude: 40.78, longitude: -73.96, accuracy: 5, speed: 1 };
	await walkTask({ data: { locations: [{ coords, timestamp: Date.now() + 1000 }] }, error: null });
	expect(activeWalk(store.getData())?.last).toMatchObject({ lat: 40.78, lon: -73.96 });
});
