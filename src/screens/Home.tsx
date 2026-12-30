import { Footprints, History, Play, Settings as SettingsIcon, SlidersHorizontal } from "lucide-react-native";
import { useState } from "react";
import { askToNotify } from "../device/notifications";
import { prepareToWalk } from "../device/walk-tracking";
import { metersWalked, shownCardio } from "../engine/cardio";
import { percentOf } from "../engine/maths";
import { lastCycle, maxFrom, preferredExercise, roundGoal, topSet, workoutState } from "../engine/query";
import type { Cycle } from "../engine/types";
import { activeWalk, distance, metersIn, startWalk, walkUnit } from "../engine/walk";
import type { Plan } from "../plan";
import { act, useData } from "../store";
import { WideButton } from "../ui/Button";
import { CycleTable } from "../ui/CycleTable";
import { ChoiceRow } from "../ui/choices";
import { load } from "../ui/format";
import { HeatBars } from "../ui/HeatBars";
import { Fill, List, Row } from "../ui/layout";
import { Notice } from "../ui/messages";
import { Panel, Stats, Tag } from "../ui/Panel";
import { type Action, Screen } from "../ui/Screen";
import { Text } from "../ui/Text";

export type Go = (to: "workout" | "exercises" | "walk" | "history" | "settings" | "setup") => void;
const WEEK = 7 * 86_400_000;

/** Where the app opens: what's next, and the way to everything else. It works with or without a cycle. */
export function Home({ cycle, plan, go }: { cycle: Cycle | null; plan: Plan | null; go: Go }) {
	const d = useData();
	const walk = activeWalk(d);
	const [problem, setProblem] = useState<string | null>(null);
	const goWalk = async () => {
		if (!walk) {
			const wrong = await prepareToWalk().catch((e) => (e instanceof Error ? e.message : String(e)));
			setProblem(wrong);
			if (wrong) return;
			await askToNotify().catch(() => {});
			if (!act(startWalk)) return;
		}
		go("walk");
	};
	const wasTest = !!(cycle ?? lastCycle(d))?.program.rounds.some((r) => r.test);
	const main: Action = plan
		? {
				label: plan.live ? "Continue workout" : "Start workout",
				icon: Play,
				onPress: () => (plan.start() ? go("workout") : undefined),
			}
		: {
				label: wasTest ? "See my maxes" : lastCycle(d) ? "Set new maxes" : "Set up my cycle",
				onPress: () => go("setup"),
			};
	return (
		<Screen
			title="Today"
			note={new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
			main={main}
			others={[
				...(plan?.other ? [plan.other] : []),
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
			{cycle && plan ? <Next cycle={cycle} plan={plan} onChange={() => go("exercises")} /> : null}
			{plan ? null : (
				<Panel
					title={wasTest ? "All tested" : lastCycle(d) ? "Cycle done" : "No cycle yet"}
					note={
						wasTest
							? "Check your maxes and build the cycle."
							: lastCycle(d)
								? "Check your new maxes and go again."
								: "Enter your one-rep maxes, or spend the first week finding them. The whole cycle is worked out from those."
					}
				/>
			)}
			<Week />
			{cycle && !cycle.program.rounds.some((r) => r.test) ? <CyclePanel cycle={cycle} plan={plan} /> : null}
		</Screen>
	);
}

function Next({ cycle, plan, onChange }: { cycle: Cycle; plan: Plan; onChange: () => void }) {
	const d = useData();
	const { at, day, round, testing, live, second, extras, today } = plan;
	const max = cycle.maxes[day.lift];
	const after = [
		{ slot: day.secondary, name: second },
		...day.extras.filter((x) => extras.includes(x.key)).map((x) => ({ slot: x, name: preferredExercise(d, x) })),
	];
	return (
		<>
			<Panel
				title={day.name}
				note={
					testing
						? "Finding your max. Start light and add weight each set. Stop at a hard set of 3, about RPE 8 or 9."
						: `Round ${at.round + 1} of ${cycle.program.rounds.length}: ${roundGoal(round.sets).long}, from your ${max} ${cycle.unit} max`
				}
				side={testing ? undefined : <Tag>{`${round.sets.length} sets`}</Tag>}
			>
				{testing ? (
					<List>
						{cycle.program.days.map((x, i) => {
							const top = topSet(d, cycle, x.lift);
							const passed = workoutState(d, cycle, at.round, i) === "passed";
							return (
								<ChoiceRow
									key={x.lift}
									label={x.name}
									detail={top ? `Max ${maxFrom(top)} ${top.unit}` : passed ? "Skipped" : "To do"}
									selected={at.day === i}
									onPress={() => (live ? undefined : plan.choose({ round: at.round, day: i }))}
								/>
							);
						})}
					</List>
				) : (
					<HeatBars
						height={120}
						bars={round.sets.map((s, i) => {
							const weight = Math.max(d.settings.bar, percentOf(max, s.pct, cycle.unit));
							const reps = `${s.reps}${s.amrap ? "+" : ""}`;
							const label = `${load(weight, reps)}, ${Math.round(s.pct * 100)}% of max`;
							return { id: String(i), pct: s.pct, weight, reps, label };
						})}
					/>
				)}
			</Panel>
			{live ? null : (
				<Panel title="Then">
					{after.map(({ slot, name }) => (
						<Row key={slot.key}>
							<Fill>
								<Text lines={1}>{name}</Text>
							</Fill>
							<Text variant="strong">{today(slot, name)}</Text>
						</Row>
					))}
					<WideButton icon={SlidersHorizontal} label="Change exercises" onPress={onChange} />
				</Panel>
			)}
		</>
	);
}

/** The last 7 days, once there's something in them. */
function Week() {
	const d = useData();
	const since = Date.now() - WEEK;
	const unit = walkUnit(d.settings.unit);
	const lifted = Object.values(d.sessions).filter((s) => !s.passed && (s.endedAt ?? 0) > since).length;
	const rides = shownCardio(d).filter((x) => x.kind === "ride" && x.endedAt > since).length;
	const meters = metersWalked(d, since);
	if (!lifted && !rides && !meters) return null;
	return (
		<Panel title="Last 7 days">
			<Stats
				unboxed
				items={[
					{ label: "Lifting", value: String(lifted) },
					{ label: `${unit === "mi" ? "Miles" : "Km"} walked`, value: (meters / metersIn(unit)).toFixed(1) },
					{ label: "Rides", value: String(rides) },
				]}
			/>
		</Panel>
	);
}

function CyclePanel({ cycle, plan }: { cycle: Cycle; plan: Plan | null }) {
	const d = useData();
	return (
		<Panel
			title="Your cycle"
			note={`Top weight for each workout, in ${cycle.unit === "lb" ? "pounds" : "kilos"}. Brighter is closer to your max.`}
		>
			<CycleTable
				cycle={cycle}
				topSet={(r, x) => {
					const lift = cycle.program.days[x]?.lift;
					const pct = Math.max(0, ...(cycle.program.rounds[r]?.sets.map((s) => s.pct) ?? []));
					return {
						pct,
						weight: lift ? Math.max(d.settings.bar, percentOf(cycle.maxes[lift], pct, cycle.unit)) : 0,
					};
				}}
				stateOf={(r, x) => workoutState(d, cycle, r, x)}
				current={plan?.at ?? null}
				disabled={!plan || plan.live}
				onPick={(spot) => plan?.choose(spot)}
			/>
		</Panel>
	);
}
