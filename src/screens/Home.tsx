import { useState } from "react";
import * as a from "../engine/actions";
import { percentOf } from "../engine/maths";
import { nextWorkout, preferredExercise, prefill, roundGoal, usualExtras, workoutState } from "../engine/query";
import type { Cycle, Slot } from "../engine/types";
import { askToNotify } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { type Action, Choice, Screen, Section, Stack } from "../ui/core";
import { CycleTable, LoadProfile, load } from "../ui/log";

type Go = (to: "workout" | "history" | "settings" | "setup") => void;
type Spot = { round: number; day: number };

export function Home({ cycle, open, go }: { cycle: Cycle; open: boolean; go: Go }) {
	const d = useData();
	const next = nextWorkout(d, cycle);
	const [picked, setPicked] = useState<Spot | null>(null);
	// Your picks for today. Until you touch them, they follow what you did last time.
	const [second, setSecond] = useState<string | null>(null);
	const [extras, setExtras] = useState<string[] | null>(null);
	const live = open ? Object.values(d.sessions).find((s) => s.endedAt === null) : undefined;
	const at = live ?? picked ?? next;
	const day = at && cycle.program.days[at.day];
	const round = at && cycle.program.rounds[at.round];
	const chosen = extras ?? (at ? usualExtras(d, cycle, at.day) : []);
	const secondary = second ?? (day ? preferredExercise(d, day.secondary) : "");

	const reset = (spot: Spot | null) => {
		setPicked(spot);
		setSecond(null);
		setExtras(null);
	};
	const start = () => {
		if (!at) return;
		if (!live) {
			clearUndo();
			askToNotify().catch(() => {});
			act((x, now) => a.startSession(x, at.round, at.day, now, { secondary, extras: chosen }));
			reset(null);
		}
		go("workout");
	};
	const today = (slot: Slot, name: string) => {
		if (!day) return "";
		const p = prefill(d, cycle, day.lift, slot, name);
		return p.why === "guess" ? "New" : load(p.weight, p.reps);
	};
	const isNext = next && at && next.round === at.round && next.day === at.day;
	const others: Action[] = [
		{ label: "History", onPress: () => go("history") },
		{ label: "Settings", onPress: () => go("settings") },
	];
	if (at && !live)
		others.push(
			isNext
				? {
						label: "Skip",
						hint: "Skip this workout",
						onPress: () => act((x, now) => a.passWorkout(x, at.round, at.day, now)),
					}
				: { label: "Go to next", onPress: () => reset(null) },
		);

	const names = day ? [...new Set([secondary, ...day.secondary.options.map((x) => x.name)])] : [];
	const listed = day
		? [
				...day.secondary.options.map((x) => x.name),
				...names.filter((n) => !day.secondary.options.some((x) => x.name === n)),
			]
		: [];
	return (
		<Screen
			title={day?.name ?? "Cycle done"}
			note={
				at && round
					? `Round ${at.round + 1} of ${cycle.program.rounds.length}: ${roundGoal(round.sets).long}`
					: "Check your new maxes and go again."
			}
			main={
				at
					? { label: live ? "Continue" : "Start", onPress: start }
					: { label: "Set new maxes", onPress: () => go("setup") }
			}
			others={others}
		>
			{day && round ? (
				<LoadProfile
					sets={round.sets.map((s, i) => ({
						id: String(i),
						pct: s.pct,
						weight: Math.max(d.settings.bar, percentOf(cycle.maxes[day.lift], s.pct, cycle.unit)),
						reps: s.reps,
						amrap: s.amrap,
					}))}
				/>
			) : null}
			{day && !live ? (
				<>
					<Section title="Second lift" note="Weights come from your last time.">
						<Stack gap="xs">
							{listed.map((name) => (
								<Choice
									key={name}
									label={name}
									detail={today(day.secondary, name)}
									on={name === secondary}
									onPress={() => setSecond(name)}
								/>
							))}
						</Stack>
					</Section>
					<Section title="Accessories">
						<Stack gap="xs">
							{day.extras.map((x) => {
								const on = chosen.includes(x.key);
								const name = preferredExercise(d, x);
								return (
									<Choice
										key={x.key}
										many
										label={name}
										detail={today(x, name)}
										on={on}
										onPress={() => setExtras(on ? chosen.filter((k) => k !== x.key) : [...chosen, x.key])}
									/>
								);
							})}
						</Stack>
					</Section>
				</>
			) : null}
			<Section title="Your cycle" note={`Top weight for each workout, in ${cycle.unit === "lb" ? "pounds" : "kilos"}.`}>
				<CycleTable
					cycle={cycle}
					top={(r, x) => {
						const lift = cycle.program.days[x]?.lift;
						const pct = Math.max(0, ...(cycle.program.rounds[r]?.sets.map((s) => s.pct) ?? []));
						return lift ? Math.max(d.settings.bar, percentOf(cycle.maxes[lift], pct, cycle.unit)) : 0;
					}}
					state={(r, x) => workoutState(d, cycle, r, x)}
					at={at}
					disabled={!!live}
					onPick={reset}
				/>
			</Section>
		</Screen>
	);
}
