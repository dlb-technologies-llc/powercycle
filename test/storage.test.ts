import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { saveCardio } from "../src/engine/cardio";
import { changeSettings } from "../src/engine/records";
import { activeSession, currentSet, deleteSession } from "../src/engine/session";
import { completeSet, editSet } from "../src/engine/sets";
import { startCycle, startSession } from "../src/engine/start-finish";
import { emptyData } from "../src/engine/types";
import { addPoints, pauseWalk, startWalk } from "../src/engine/walk";
import { prime } from "../src/programs/prime";
import { type Db, load, MIGRATIONS, migrate, save } from "../src/storage/sql";

const open = (): Db => {
	const s = new Database(":memory:");
	return {
		exec: (q) => void s.run(q),
		run: (q, p) => void s.query(q).run(...p),
		all: (q) => s.query(q).all() as Record<string, unknown>[],
		tx: (w) => s.transaction(w)(),
	};
};
const T = 1_800_000_000_000;

test("everything survives a restart, including changes, deletes and undo", () => {
	const db = open();
	migrate(db);
	migrate(db); // safe to repeat
	expect(load(db)).toEqual(emptyData());
	let d = emptyData();
	const step = (next: typeof d) => {
		save(db, d, next);
		d = next;
		expect(load(db)).toEqual(d);
	};
	step(startCycle(d, prime, "kg", { squat: 142.5, bench: 100, deadlift: 180, press: 60 }, T));
	step(startSession(d, 0, 0, T));
	const session = activeSession(d) ?? expect.unreachable();
	const set = currentSet(d, session) ?? expect.unreachable();
	const before = d;
	step(completeSet(editSet(d, set.id, { weight: 62.5, reps: 9 }, T), set.id, T));
	const ride = { id: "r", kind: "ride", title: "Ride", startedAt: T, endedAt: T + 9, meters: null } as const;
	step(saveCardio(d, [{ ...ride, calories: 200, heartRate: null, updatedAt: T }]));
	step(startWalk(d, T));
	step(addPoints(d, [{ lat: 40.78, lon: -73.96, at: T, accuracy: 5, speed: 1 }]));
	step(addPoints(d, [{ lat: 40.7802, lon: -73.96, at: T + 20_000, accuracy: 5, speed: 1 }]));
	step(pauseWalk(d, T + 30_000));
	step(before);
	step(deleteSession(d, session.id));
});

test("a failed write changes nothing", () => {
	const db = open();
	migrate(db);
	const d = startCycle(emptyData(), prime, "lb", { squat: 1, bench: 1, deadlift: 1, press: 1 }, T);
	let calls = 0;
	const flaky: Db = {
		...db,
		run: (q, p) => {
			if (++calls === 2) throw new Error("disk full");
			db.run(q, p);
		},
	};
	const changed = changeSettings(d, { bar: 35 });
	expect(() => save(flaky, emptyData(), changed)).toThrow("disk full");
	expect(load(db)).toEqual(emptyData());
});

test("refuses data from a newer version", () => {
	const db = open();
	db.exec("PRAGMA user_version = 99");
	expect(() => migrate(db)).toThrow("newer version");
});

test("data from the first release upgrades with nothing lost", () => {
	const db = open();
	db.exec(MIGRATIONS[0] ?? "");
	db.exec("PRAGMA user_version = 1");
	const d = startSession(
		startCycle(emptyData(), prime, "lb", { squat: 315, bench: 225, deadlift: 405, press: 135 }, T),
		0,
		0,
		T,
	);
	const old = Object.fromEntries(Object.entries(d.sets).map(([id, { restedSec: _, rpe: __, ...s }]) => [id, s]));
	save(db, emptyData(), { ...d, sets: old as typeof d.sets });
	migrate(db);
	expect(load(db)).toEqual(d);
});
