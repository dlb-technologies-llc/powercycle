import { Data, emptyData } from "../engine/types";

/** The few database calls we need, so tests can run the same SQL without a phone. */
export interface Db {
	exec(sql: string): void;
	run(sql: string, params: (string | number | null)[]): void;
	all(sql: string): Record<string, unknown>[];
	tx(work: () => void): void;
}

// Add a new entry to change the database. Never edit one that has shipped.
export const MIGRATIONS = [
	`CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
	 CREATE TABLE cycle (id TEXT PRIMARY KEY, program TEXT NOT NULL, unit TEXT NOT NULL, maxes TEXT NOT NULL,
		startedAt INTEGER NOT NULL, endedAt INTEGER, updatedAt INTEGER NOT NULL);
	 CREATE TABLE session (id TEXT PRIMARY KEY, cycleId TEXT NOT NULL, round INTEGER NOT NULL, day INTEGER NOT NULL,
		focus INTEGER NOT NULL, passed INTEGER NOT NULL, startedAt INTEGER NOT NULL, endedAt INTEGER, updatedAt INTEGER NOT NULL);
	 CREATE TABLE set_log (id TEXT PRIMARY KEY, sessionId TEXT NOT NULL, ex INTEGER NOT NULL, idx INTEGER NOT NULL,
		kind TEXT NOT NULL, slot TEXT NOT NULL, exercise TEXT NOT NULL, unit TEXT NOT NULL,
		planWeight REAL NOT NULL, planReps INTEGER NOT NULL, planRepsMax INTEGER NOT NULL, amrap INTEGER NOT NULL,
		weight REAL NOT NULL, reps INTEGER NOT NULL, restSec INTEGER NOT NULL, status TEXT NOT NULL,
		doneAt INTEGER, updatedAt INTEGER NOT NULL);`,
	"ALTER TABLE set_log ADD COLUMN restedSec INTEGER;",
	"ALTER TABLE set_log ADD COLUMN rpe REAL;",
	`CREATE TABLE walk (id TEXT PRIMARY KEY, unit TEXT NOT NULL, startedAt INTEGER NOT NULL, endedAt INTEGER,
		pausedAt INTEGER, pausedMs INTEGER NOT NULL, meters REAL NOT NULL, movingMs INTEGER NOT NULL,
		splits TEXT NOT NULL, route TEXT NOT NULL, last TEXT, updatedAt INTEGER NOT NULL);`,
	`CREATE TABLE cardio (id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, startedAt INTEGER NOT NULL,
		endedAt INTEGER NOT NULL, meters REAL, calories REAL, heartRate REAL, hidden INTEGER NOT NULL, updatedAt INTEGER NOT NULL);`,
];

const TABLES = {
	cycles: { table: "cycle", json: ["program", "maxes"], bool: [] },
	sessions: { table: "session", json: [], bool: ["passed"] },
	sets: { table: "set_log", json: [], bool: ["amrap"] },
	walks: { table: "walk", json: ["splits", "last"], bool: [] },
	cardio: { table: "cardio", json: [], bool: ["hidden"] },
} as const satisfies Record<string, { table: string; json: readonly string[]; bool: readonly string[] }>;
type Name = keyof typeof TABLES;
const NAMES: Name[] = ["cycles", "sessions", "sets", "walks", "cardio"];

const encode = (v: unknown): string | number | null => {
	if (v === null || typeof v === "string" || typeof v === "number") return v;
	if (typeof v === "boolean") return v ? 1 : 0;
	return JSON.stringify(v);
};

export function migrate(db: Db) {
	const version = Number(db.all("PRAGMA user_version")[0]?.user_version ?? 0);
	if (version > MIGRATIONS.length)
		throw new Error("This data was saved by a newer version of PowerCycle. Update the app to open it.");
	MIGRATIONS.slice(version).forEach((sql, i) => {
		db.tx(() => {
			db.exec(sql);
			db.exec(`PRAGMA user_version = ${version + i + 1}`);
		});
	});
}

export function load(db: Db): Data {
	const raw: Record<string, unknown> = { ...emptyData() };
	for (const row of db.all("SELECT key, value FROM kv")) raw[String(row.key)] = JSON.parse(String(row.value));
	for (const name of NAMES) {
		const { table, json, bool } = TABLES[name];
		raw[name] = Object.fromEntries(
			db.all(`SELECT * FROM ${table}`).map((row) => {
				const out: Record<string, unknown> = { ...row };
				for (const k of json) out[k] = JSON.parse(String(row[k]));
				for (const k of bool) out[k] = row[k] === 1;
				return [row.id, out];
			}),
		);
	}
	return Data.parse(raw);
}

/** Writes only what changed, all or nothing. */
export function save(db: Db, prev: Data, next: Data) {
	db.tx(() => {
		for (const key of ["settings", "rest"] as const)
			if (prev[key] !== next[key])
				db.run("INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)", [key, JSON.stringify(next[key])]);
		for (const name of NAMES) {
			const { table } = TABLES[name];
			const before: Record<string, object> = prev[name];
			const after: Record<string, object> = next[name];
			if (before === after) continue;
			for (const [id, row] of Object.entries(after)) {
				if (before[id] === row) continue;
				const cols = Object.entries(row);
				db.run(
					`INSERT OR REPLACE INTO ${table} (${cols.map(([k]) => k).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
					cols.map(([, v]) => encode(v)),
				);
			}
			for (const id of Object.keys(before)) if (!(id in after)) db.run(`DELETE FROM ${table} WHERE id = ?`, [id]);
		}
	});
}
