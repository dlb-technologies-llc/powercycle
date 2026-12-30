import type { Lift, SetLog } from "../engine/types";

export const LIFT_NAME: Record<Lift, string> = {
	squat: "Squat",
	bench: "Bench press",
	deadlift: "Deadlift",
	press: "Overhead press",
};

/** Seconds as minutes and seconds. */
export const restTime = (seconds: number) =>
	`${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`;
/** 45 min, or 1 h 05 min from an hour up. */
export function hoursAndMinutes(ms: number) {
	const minutes = Math.round(ms / 60_000);
	if (!minutes && ms) return "Under 1 min";
	if (minutes < 60) return `${minutes} min`;
	return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
const ELEVEN_MONTHS = 335 * 86_400_000;
/** Dec 19, with the year once it's long enough ago to wonder. */
export const shortDate = (at: number) =>
	new Date(at).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		year: Date.now() - at > ELEVEN_MONTHS ? "numeric" : undefined,
	});
/** A weight and its reps. No weight means bodyweight. */
export const load = (weight: number | string, reps: string | number) => `${weight || "BW"} × ${reps}`;
/** The reps asked for: a number, a range, or "at least". */
export const repsPlan = (set: SetLog) =>
	set.planRepsMax > set.planReps ? `${set.planReps}–${set.planRepsMax}` : `${set.planReps}${set.amrap ? "+" : ""}`;

/** An exercise name mid-sentence, keeping proper names capitalized. */
export const midSentence = (name: string) => (name.startsWith("Romanian") ? name : name.toLowerCase());
