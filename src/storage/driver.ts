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

/** Opens a profile and saves to it from then on. If it can't be opened, saving stays where it was. */
export const openData = (profile: Profile): Data => {
	const next = connect(profile);
	migrate(next);
	const data = load(next);
	db = next;
	return data;
};
export const saveData = (prev: Data, next: Data) => save(db, prev, next);
export const lastProfile = (): Profile => (Storage.getItemSync(KEY) === "test" ? "test" : "mine");
export const rememberProfile = (profile: Profile) => Storage.setItemSync(KEY, profile);
