import { openDatabaseSync } from "expo-sqlite";
import Storage from "expo-sqlite/kv-store";
import type { Data, Profile } from "../engine/types";
import { type Db, load, migrate, save } from "./sql";

// Each profile is its own file, so nothing done in one can reach the other.
const FILE: Record<Profile, string> = { mine: "powercycle.db", test: "powercycle-test.db" };
const KEY = "profile";
let db: Db;

const connect = (profile: Profile): Db => {
	const sqlite = openDatabaseSync(FILE[profile]);
	return {
		exec: (sql) => sqlite.execSync(sql),
		run: (sql, params) => void sqlite.runSync(sql, params),
		all: (sql) => sqlite.getAllSync<Record<string, unknown>>(sql),
		tx: (work) => sqlite.withTransactionSync(work),
	};
};

/** Reads a profile. Saving stays where it was until you call `saveHere`, so a switch can't stop halfway. */
export const openData = (profile: Profile): { data: Data; saveHere: () => void } => {
	const next = connect(profile);
	migrate(next);
	return {
		data: load(next),
		saveHere: () => {
			db = next;
		},
	};
};
export const saveData = (prev: Data, next: Data) => save(db, prev, next);
export const lastProfile = (): Profile => (Storage.getItemSync(KEY) === "test" ? "test" : "mine");
export const rememberProfile = (profile: Profile) => Storage.setItemSync(KEY, profile);
