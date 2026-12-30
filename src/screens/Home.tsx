import { ChartLine, Footprints, History, Play, Settings as SettingsIcon, SlidersHorizontal } from "lucide-react-native";
import { useState } from "react";
import { askToNotify } from "../device/notifications";
import { prepareToWalk } from "../device/walk-tracking";
import { buildSession } from "../engine/build-session";
import { metersWalked, shownCardio } from "../engine/cardio";
import { lastCycle, roundGoal, workoutStatus } from "../engine/cycle";
import { maxFromSet, topSet } from "../engine/maxes";
import { activeSession } from "../engine/session";
import { preferredExercise } from "../engine/suggestions";
import { estimateMinutes, minutesLeft } from "../engine/time-estimate";
import type { Cycle } from "../engine/types";
import { activeWalk, startWalk } from "../engine/walk";
import { distanceUnit, formatDistance, metersPer } from "../engine/walk-stats";
import { percentOf } from "../engine/weights";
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

export type Go = (to: "workout" | "exercises" | "walk" | "progress" | "history" | "settings" | "setup") => void;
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
				label: plan.isUnderWay ? "Continue workout" : "Start workout",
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
					label: walk ? `Walk, ${formatDistance(walk)} ${walk.unit}` : "Start a walk",
					icon: Footprints,
					onPress: () => void goWalk(),
				},
			]}
			tools={[
				{ icon: ChartLine, label: "Progress", onPress: () => go("progress") },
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

/** Whether it fits before your next meeting, and what does if it doesn't. */
function useTimeNote(cycle: Cycle, { position, day, second, extras, isFindingMax, isUnderWay }: Plan) {
	const d = useData();
	if (isUnderWay) {
		const session = activeSession(d);
		const minutes = session && minutesLeft(d, session.id);
		return minutes ? `About ${minutes} min left.` : null;
	}
	if (isFindingMax) return null;
	const { sets } = buildSession(d, cycle, position.round, position.day, Date.now(), { secondary: second, extras });
	const withoutExtras = sets.filter((s) => s.kind !== "extra");
	const shorter =
		withoutExtras.length < sets.length
			? { name: "Main and second lift", sets: withoutExtras }
			: { name: `${day.name} alone`, sets: sets.filter((s) => s.kind === "main") };
	return `About ${estimateMinutes(d, sets)} min. ${shorter.name}: ${estimateMinutes(d, shorter.sets)}.`;
}

function Next({ cycle, plan, onChange }: { cycle: Cycle; plan: Plan; onChange: () => void }) {
	const d = useData();
	const { position, day, round, isFindingMax, isUnderWay, second, extras, startingLoad } = plan;
	const timeNote = useTimeNote(cycle, plan);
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
					isFindingMax
						? "Finding your max. Start light and add weight each set. Stop at a hard set of 3, about RPE 8 or 9."
						: `Round ${position.round + 1} of ${cycle.program.rounds.length}: ${roundGoal(round.sets).long}, from your ${max} ${cycle.unit} max`
				}
				side={isFindingMax ? undefined : <Tag>{`${round.sets.length} sets`}</Tag>}
			>
				{isFindingMax ? (
					<List>
						{cycle.program.days.map((x, i) => {
							const top = topSet(d, cycle, x.lift);
							const passed = workoutStatus(d, cycle, position.round, i) === "skipped";
							return (
								<ChoiceRow
									key={x.lift}
									label={x.name}
									detail={top ? `Max ${maxFromSet(top)} ${top.unit}` : passed ? "Skipped" : "To do"}
									selected={position.day === i}
									onPress={() => (isUnderWay ? undefined : plan.chooseWorkout({ round: position.round, day: i }))}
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
				{timeNote ? <Text soft>{timeNote}</Text> : null}
			</Panel>
			{isUnderWay ? null : (
				<Panel title="Then">
					{after.map(({ slot, name }) => (
						<Row key={slot.key}>
							<Fill>
								<Text lines={1}>{name}</Text>
							</Fill>
							<Text variant="strong">{startingLoad(slot, name)}</Text>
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
	const unit = distanceUnit(d.settings.unit);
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
					{ label: `${unit === "mi" ? "Miles" : "Km"} walked`, value: (meters / metersPer(unit)).toFixed(1) },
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
				stateOf={(r, x) => workoutStatus(d, cycle, r, x)}
				current={plan?.position ?? null}
				disabled={!plan || plan.isUnderWay}
				onPick={(spot) => plan?.chooseWorkout(spot)}
			/>
		</Panel>
	);
}
