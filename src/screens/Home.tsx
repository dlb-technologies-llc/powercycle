import { Footprints, History, Play, Settings as SettingsIcon, SkipForward } from "lucide-react-native";
import { useState } from "react";
import * as a from "../engine/actions";
import { percentOf } from "../engine/maths";
import {
	isLight,
	isTest,
	maxFrom,
	nextWorkout,
	preferredExercise,
	prefill,
	roundGoal,
	topSet,
	usualExtras,
	workoutState,
} from "../engine/query";
import type { Cycle, Slot } from "../engine/types";
import { activeWalk, distance, startWalk } from "../engine/walk";
import { askToNotify } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { readyToWalk } from "../track";
import { type Action, Choice, List, Notice, Panel, Screen, Tag } from "../ui/core";
import { CycleTable, HeatBars, load } from "../ui/log";

type Go = (to: "workout" | "walk" | "history" | "settings" | "setup") => void;
type Spot = { round: number; day: number };

export function Home({ cycle, open, go }: { cycle: Cycle; open: boolean; go: Go }) {
	const d = useData();
	const next = nextWorkout(d, cycle);
	const walk = activeWalk(d);
	const [problem, setProblem] = useState<string | null>(null);
	const [picked, setPicked] = useState<Spot | null>(null);
	// Your picks for today. Until you touch them, they follow what you did last time.
	const [second, setSecond] = useState<string | null>(null);
	const [extras, setExtras] = useState<string[] | null>(null);
	const live = open ? Object.values(d.sessions).find((s) => s.endedAt === null) : undefined;
	const at = live ?? picked ?? next;
	const day = at && cycle.program.days[at.day];
	const round = at && cycle.program.rounds[at.round];
	const light = !!at && isLight(cycle, at.round);
	const testing = !!at && isTest(cycle, at.round);
	const wasTest = cycle.program.rounds.some((r) => r.test);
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
		const p = prefill(d, cycle, day.lift, slot, name, light);
		// Until the main lift is tested there's nothing honest to show for a new exercise.
		return testing && !p.last ? "" : load(p.weight, p.reps);
	};
	const goWalk = async () => {
		if (!walk) {
			const wrong = await readyToWalk().catch((e) => (e instanceof Error ? e.message : String(e)));
			setProblem(wrong);
			if (wrong) return;
			await askToNotify().catch(() => {});
			if (!act(startWalk)) return;
		}
		go("walk");
	};
	const isNext = next && at && next.round === at.round && next.day === at.day;
	const others: Action[] =
		!at || live
			? []
			: isNext
				? [
						{
							label: "Skip this workout",
							icon: SkipForward,
							onPress: () => act((x, now) => a.passWorkout(x, at.round, at.day, now)),
						},
					]
				: [{ label: "Go to next workout", onPress: () => reset(null) }];

	const names = day ? [...new Set([secondary, ...day.secondary.options.map((x) => x.name)])] : [];
	const listed = day
		? [
				...day.secondary.options.map((x) => x.name),
				...names.filter((n) => !day.secondary.options.some((x) => x.name === n)),
			]
		: [];
	return (
		<Screen
			title={day?.name ?? (wasTest ? "All tested" : "Cycle done")}
			note={
				testing
					? "Finding your maxes, one lift at a time"
					: at && round
						? `Round ${at.round + 1} of ${cycle.program.rounds.length}: ${roundGoal(round.sets).long}`
						: wasTest
							? "Check your maxes and build the cycle."
							: "Check your new maxes and go again."
			}
			main={
				at
					? { label: live ? "Continue" : "Start workout", icon: Play, onPress: start }
					: { label: wasTest ? "See my maxes" : "Set new maxes", onPress: () => go("setup") }
			}
			others={[
				...others,
				{
					label: walk ? `Walk, ${distance(walk)} ${walk.unit}` : "Start a walk",
					icon: Footprints,
					onPress: () => void goWalk(),
				},
			]}
			tools={[
				{ icon: History, label: "History", onPress: () => go("history") },
				{ icon: SettingsIcon, label: "Settings", onPress: () => go("settings") },
			]}
		>
			{problem ? <Notice>{problem}</Notice> : null}
			{testing ? (
				<Panel title="Main lift" note="Start light and add weight each set. Stop at a hard set of 3, about RPE 8 or 9.">
					<List>
						{cycle.program.days.map((x, i) => {
							const top = topSet(d, cycle, x.lift);
							return (
								<Choice
									key={x.lift}
									label={x.name}
									detail={
										top
											? `Max ${maxFrom(top)} ${top.unit}`
											: workoutState(d, cycle, at.round, i) === "passed"
												? "Skipped"
												: "To do"
									}
									on={at.day === i}
									onPress={() => (live ? undefined : reset({ round: at.round, day: i }))}
								/>
							);
						})}
					</List>
				</Panel>
			) : null}
			{day && round && !testing ? (
				<Panel
					title="Main lift"
					note={`From your ${cycle.maxes[day.lift]} ${cycle.unit} max`}
					side={<Tag>{`${round.sets.length} sets`}</Tag>}
				>
					<HeatBars
						tall={150}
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
				</Panel>
			) : null}
			{day && !live ? (
				<>
					<Panel
						title="Second lift"
						note={`Pick one. ${light ? "Two easy sets" : "Four sets"}, with the weight worked out for you.`}
					>
						<List>
							{listed.map((name) => (
								<Choice
									key={name}
									label={name}
									detail={today(day.secondary, name)}
									on={name === secondary}
									onPress={() => setSecond(name)}
								/>
							))}
						</List>
					</Panel>
					<Panel title="Accessories" note={`Optional. ${light ? "Two easy" : "Three"} sets each.`}>
						<List>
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
						</List>
					</Panel>
				</>
			) : null}
			{wasTest ? null : (
				<Panel
					title="Your cycle"
					note={`Top weight for each workout, in ${cycle.unit === "lb" ? "pounds" : "kilos"}. Brighter is closer to your max.`}
				>
					<CycleTable
						cycle={cycle}
						top={(r, x) => {
							const lift = cycle.program.days[x]?.lift;
							const pct = Math.max(0, ...(cycle.program.rounds[r]?.sets.map((s) => s.pct) ?? []));
							return {
								pct,
								weight: lift ? Math.max(d.settings.bar, percentOf(cycle.maxes[lift], pct, cycle.unit)) : 0,
							};
						}}
						state={(r, x) => workoutState(d, cycle, r, x)}
						at={at}
						disabled={!!live}
						onPick={reset}
					/>
				</Panel>
			)}
		</Screen>
	);
}
