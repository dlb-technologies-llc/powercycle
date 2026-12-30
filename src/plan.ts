import { SkipForward } from "lucide-react-native";
import { useState } from "react";
import { askToNotify } from "./device/notifications";
import { type CyclePosition, isFindingMaxes, isLightRound, nextWorkout } from "./engine/cycle";
import { activeSession } from "./engine/session";
import { skipWorkout, startSession } from "./engine/start-finish";
import { preferredExercise, suggestSet, usualExtras } from "./engine/suggestions";
import type { Cycle, Slot } from "./engine/types";
import { act, clearUndo, useData } from "./store";
import { load } from "./ui/format";
import type { Action } from "./ui/Screen";

/** What you've changed for one cycle. Null means you haven't, so it follows the usual. */
interface Picks {
	cycleId: string;
	position: CyclePosition | null;
	second: string | null;
	extras: string[] | null;
}

/** The workout you're about to do. Until you change something, it follows the cycle and what you did last time. */
export function usePlan(cycle: Cycle | null) {
	const d = useData();
	const [savedPicks, setPicks] = useState<Picks | null>(null);
	if (!cycle) return null;
	const noPicks: Picks = { cycleId: cycle.id, position: null, second: null, extras: null };
	const picks = savedPicks?.cycleId === cycle.id ? savedPicks : noPicks;
	const next = nextWorkout(d, cycle);
	const session = activeSession(d);
	const position = session ?? picks.position ?? next;
	const day = position && cycle.program.days[position.day];
	const round = position && cycle.program.rounds[position.round];
	if (!position || !day || !round) return null;

	const isLight = isLightRound(cycle, position.round);
	const isFindingMax = isFindingMaxes(cycle, position.round);
	const second = picks.second ?? preferredExercise(d, day.secondary);
	const extras = picks.extras ?? usualExtras(d, cycle, position.day);
	const chooseWorkout = (chosen: CyclePosition | null) => setPicks({ ...noPicks, position: chosen });
	const isNext = next?.round === position.round && next.day === position.day;
	const other: Action | null = session
		? null
		: isNext
			? {
					label: "Skip this workout",
					icon: SkipForward,
					onPress: () => act((x, now) => skipWorkout(x, position.round, position.day, now)),
				}
			: { label: "Go to next workout", onPress: () => chooseWorkout(null) };
	return {
		position,
		day,
		round,
		isLight,
		isFindingMax,
		/** You've started it and not finished yet. */
		isUnderWay: !!session,
		second,
		extras,
		/** The other thing you can do from here, besides starting. */
		other,
		chooseWorkout,
		setSecond: (name: string) => setPicks({ ...picks, second: name }),
		setExtras: (keys: string[]) => setPicks({ ...picks, extras: keys }),
		/** The weight and reps an exercise would start with today. */
		startingLoad: (slot: Slot, exercise: string) => {
			const { weight, reps, last } = suggestSet(d, cycle, day.lift, slot, exercise, isLight);
			// Until the main lift is tested there's nothing honest to show for a new exercise.
			return isFindingMax && !last ? "" : load(weight, reps);
		},
		/** Starts it, unless it's already under way. Returns whether there's a workout to show. */
		start: () => {
			if (session) return true;
			clearUndo();
			askToNotify().catch(() => {});
			const started = act((x, now) =>
				startSession(x, position.round, position.day, now, { secondary: second, extras }),
			);
			if (started) setPicks(null);
			return started;
		},
	};
}
export type Plan = NonNullable<ReturnType<typeof usePlan>>;
