import type { SetLog } from "../engine/types";

/** Seconds as minutes and seconds. */
export const restTime = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;
/** A weight and its reps. No weight means bodyweight. */
export const load = (weight: number, reps: string | number) => `${weight || "BW"} × ${reps}`;
/** The reps asked for: a number, a range, or "at least". */
export const repsPlan = (set: SetLog) =>
	set.planRepsMax > set.planReps ? `${set.planReps}–${set.planRepsMax}` : `${set.planReps}${set.amrap ? "+" : ""}`;

/** An exercise name mid-sentence, keeping proper names capitalized. */
export const midSentence = (name: string) => (name.startsWith("Romanian") ? name : name.toLowerCase());
