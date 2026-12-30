import { SkipForward } from "lucide-react-native";
import { useState } from "react";
import { askToNotify } from "./device/notifications";
import * as a from "./engine/actions";
import { activeSession, isLight, isTest, nextWorkout, preferredExercise, prefill, usualExtras } from "./engine/query";
import type { Cycle, Slot } from "./engine/types";
import { act, clearUndo, useData } from "./store";
import { load } from "./ui/format";
import type { Action } from "./ui/Screen";

export type Spot = { round: number; day: number };
interface Picks {
	cycleId: string;
	spot: Spot | null;
	second: string | null;
	extras: string[] | null;
}

/** The workout you're about to do. Until you change something, it follows the cycle and what you did last time. */
export function usePlan(cycle: Cycle | null) {
	const d = useData();
	const [kept, setPicks] = useState<Picks | null>(null);
	if (!cycle) return null;
	const none: Picks = { cycleId: cycle.id, spot: null, second: null, extras: null };
	const picks = kept?.cycleId === cycle.id ? kept : none;
	const next = nextWorkout(d, cycle);
	const live = activeSession(d);
	const at = live ?? picks.spot ?? next;
	const day = at && cycle.program.days[at.day];
	const round = at && cycle.program.rounds[at.round];
	if (!at || !day || !round) return null;

	const light = isLight(cycle, at.round);
	const testing = isTest(cycle, at.round);
	const second = picks.second ?? preferredExercise(d, day.secondary);
	const extras = picks.extras ?? usualExtras(d, cycle, at.day);
	const choose = (spot: Spot | null) => setPicks({ ...none, spot });
	const isNext = next?.round === at.round && next.day === at.day;
	const other: Action | null = live
		? null
		: isNext
			? {
					label: "Skip this workout",
					icon: SkipForward,
					onPress: () => act((x, now) => a.passWorkout(x, at.round, at.day, now)),
				}
			: { label: "Go to next workout", onPress: () => choose(null) };
	return {
		at,
		day,
		round,
		light,
		testing,
		live: !!live,
		second,
		extras,
		other,
		choose,
		setSecond: (name: string) => setPicks({ ...picks, second: name }),
		setExtras: (keys: string[]) => setPicks({ ...picks, extras: keys }),
		/** The weight and reps an exercise would start with today. */
		today: (slot: Slot, name: string) => {
			const p = prefill(d, cycle, day.lift, slot, name, light);
			// Until the main lift is tested there's nothing honest to show for a new exercise.
			return testing && !p.last ? "" : load(p.weight, p.reps);
		},
		start: () => {
			if (live) return true;
			clearUndo();
			askToNotify().catch(() => {});
			const ok = act((x, now) => a.startSession(x, at.round, at.day, now, { secondary: second, extras }));
			if (ok) setPicks(null);
			return ok;
		},
	};
}
export type Plan = NonNullable<ReturnType<typeof usePlan>>;
