import { expect, test } from "bun:test";
import { addExtra } from "../../src/engine/build-session";
import { changeSettings } from "../../src/engine/records";
import { editSet, skipRemaining } from "../../src/engine/sets";
import { revert } from "../../src/engine/undo";
import { done, now, sessionOf, started, T } from "./training";

test("undo reverses one action and keeps later corrections", () => {
	const one = done(started());
	const id = one.rest?.setId ?? "";
	const skipped = skipRemaining(one, sessionOf(one).id, T);
	const fixed = changeSettings(editSet(skipped, id, { reps: 7 }, T), { bar: 35 });
	const back = revert(fixed, one, skipped);
	expect(back.sets[id]).toMatchObject({ status: "done", reps: 7 });
	expect(now(back).idx).toBe(1);
	expect(back.settings.bar).toBe(35);
	expect(back.rest).toEqual(one.rest);
});

test("undo brings back a set's rest and takes away what the action added", () => {
	const before = started();
	const extra = addExtra(before, sessionOf(before).id, "quads", T);
	expect(revert(extra, before, extra)).toEqual(before);
	const resting = done(before);
	const next = done(resting, T + 90_000);
	expect(revert(next, resting, next)).toEqual(resting);
});
