import { describe, expect, test } from "bun:test";
import { endRest } from "../../src/engine/rest";
import { done, started, T } from "./training";

describe("rest", () => {
	test("starting early records what you took", () => {
		let d = done(started());
		const id = d.rest?.setId ?? "";
		d = endRest(d, T + 41_000);
		expect(d.rest).toBeNull();
		expect(d.sets[id]?.restedSec).toBe(41);
	});
	test("rest keeps going past the timer until you start", () => {
		const d = done(started());
		const id = d.rest?.setId ?? "";
		expect(d.rest?.total).toBe(60);
		expect(endRest(d, T + 200_000).sets[id]?.restedSec).toBe(200);
	});
});
