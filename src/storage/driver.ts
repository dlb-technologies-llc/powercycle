import { openDatabaseSync } from "expo-sqlite";
import type { Data } from "../engine/types";
import { type Db, load, migrate, save } from "./sql";

const sqlite = openDatabaseSync("powercycle.db");
const db: Db = {
	exec: (sql) => sqlite.execSync(sql),
	run: (sql, params) => void sqlite.runSync(sql, params),
	all: (sql) => sqlite.getAllSync<Record<string, unknown>>(sql),
	tx: (work) => sqlite.withTransactionSync(work),
};

export const openData = (): Data => {
	migrate(db);
	return load(db);
};
export const saveData = (prev: Data, next: Data) => save(db, prev, next);
