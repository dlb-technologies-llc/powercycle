import { expect } from "bun:test";
import { activeCycle } from "../../src/engine/cycle";
import { activeSession, currentSet } from "../../src/engine/session";
import { completeSet, editSet } from "../../src/engine/sets";
import { startCycle, startSession } from "../../src/engine/start-finish";
import { type Data, emptyData } from "../../src/engine/types";
import { prime } from "../../src/programs/prime";

// Short ways to get some training done, shared by the engine tests.

export const MAXES = { squat: 315, bench: 225, deadlift: 405, press: 135 };
export const T = 1_800_000_000_000;
export const fresh = () => startCycle(emptyData(), prime, "lb", MAXES, T);
export const started = (round = 0, day = 0, d = fresh()) => startSession(d, round, day, T);

export const cycleOf = (d: Data) => activeCycle(d) ?? expect.unreachable();
export const sessionOf = (d: Data) => activeSession(d) ?? expect.unreachable();
/** The set to do now. */
export const now = (d: Data) => currentSet(d, sessionOf(d)) ?? expect.unreachable();
/** Does the current set, with whatever you changed about it. */
export const done = (d: Data, t = T, change = {}) => completeSet(editSet(d, now(d).id, change, t), now(d).id, t);
