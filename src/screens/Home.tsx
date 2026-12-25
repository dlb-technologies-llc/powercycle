import { useState } from "react";
import * as a from "../engine/actions";
import { percentOf } from "../engine/maths";
import { nextWorkout, preferredExercise, prefill, roundGoal, usualExtras, workoutState } from "../engine/query";
import type { Cycle, Slot } from "../engine/types";
import { askToNotify } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { type Action, Chip, Chips, Screen, Section } from "../ui/core";
import { CycleTable, HeatBars, load } from "../ui/log";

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
				<HeatBars
					tall={190}
					bars={round.sets.map((s, i) => {
						const weight = Math.max(d.settings.bar, percentOf(cycle.maxes[day.lift], s.pct, cycle.unit));
						const reps = `${s.reps}${s.amrap ? "+" : ""}`;
						return {
							id: String(i),
							pct: s.pct,
							weight,
							reps,
							label: `${load(weight, reps)}, ${Math.round(s.pct * 100)}% of max`,
						};
					})}
				/>
			) : null}
			{day && !live ? (
				<>
					<Section title="Second lift" note="Weights come from your last time.">
						<Chips>
							{listed.map((name) => (
								<Chip
									key={name}
									label={name}
									detail={today(day.secondary, name)}
									on={name === secondary}
									onPress={() => setSecond(name)}
								/>
							))}
						</Chips>
					</Section>
					<Section title="Accessories">
						<Chips>
							{day.extras.map((x) => {
								const on = chosen.includes(x.key);
								const name = preferredExercise(d, x);
								return (
									<Chip
										key={x.key}
										many
										label={name}
										detail={today(x, name)}
										on={on}
										onPress={() => setExtras(on ? chosen.filter((k) => k !== x.key) : [...chosen, x.key])}
									/>
								);
							})}
						</Chips>
					</Section>
				</>
			) : null}
			<Section
				title="Your cycle"
				note={`Top weight for each workout, in ${cycle.unit === "lb" ? "pounds" : "kilos"}. Hotter means closer to your max.`}
			>
				<CycleTable
					cycle={cycle}
					top={(r, x) => {
						const lift = cycle.program.days[x]?.lift;
						const pct = Math.max(0, ...(cycle.program.rounds[r]?.sets.map((s) => s.pct) ?? []));
						return { pct, weight: lift ? Math.max(d.settings.bar, percentOf(cycle.maxes[lift], pct, cycle.unit)) : 0 };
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
