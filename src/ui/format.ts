import type { SetLog } from "../engine/types";

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, "0")}`;
export const load = (weight: number, reps: string | number) => `${weight || "BW"} × ${reps}`;
export const repsPlan = (s: SetLog) =>
	s.planRepsMax > s.planReps ? `${s.planReps}–${s.planRepsMax}` : `${s.planReps}${s.amrap ? "+" : ""}`;

/** An exercise name mid-sentence, keeping proper names capitalized. */
export const midSentence = (name: string) => (name.startsWith("Romanian") ? name : name.toLowerCase());
