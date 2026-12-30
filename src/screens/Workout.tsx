import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect } from "react";
import { currentSet } from "../engine/session";
import type { Session } from "../engine/types";
import { useData } from "../store";
import { WorkoutLift } from "./WorkoutLift";
import { WorkoutSummary } from "./WorkoutSummary";

/** The workout you're doing: one set at a time, then how it went. */
export function Workout({ session, onLeave }: { session: Session; onLeave: () => void }) {
	useEffect(() => {
		// Best effort: some browsers refuse, and that shouldn't interrupt a workout.
		const awake = activateKeepAwakeAsync("workout").catch(() => {});
		return () => void awake.then(() => deactivateKeepAwake("workout")).catch(() => {});
	}, []);
	const set = currentSet(useData(), session);
	return set ? (
		<WorkoutLift session={session} set={set} onLeave={onLeave} />
	) : (
		<WorkoutSummary session={session} onLeave={onLeave} />
	);
}
