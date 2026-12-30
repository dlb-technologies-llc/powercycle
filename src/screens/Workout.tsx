import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { ArrowLeft, Check, Flag, Play, Plus, Repeat2, Undo2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { addExtra, swapExercise } from "../engine/build-session";
import { isFindingMaxes, isLightRound, targetRpe } from "../engine/cycle";
import { isRampSet, maxFromSet, TOP_SET_RPE, topSet } from "../engine/maxes";
import { endRest, trainingMs } from "../engine/rest";
import { currentSet, type Exercise, focusExercise, sessionExercises } from "../engine/session";
import { completeSet, finishRamp, skipExercise, skipRemaining, skipSet } from "../engine/sets";
import { finishSession } from "../engine/start-finish";
import { preferredExercise, suggestSet } from "../engine/suggestions";
import type { Data, Rest, Session, SetLog } from "../engine/types";
import { estimateMax, roundTo, weightStep } from "../engine/weights";
import { act, actUndoable, clearUndo, undo, useCanUndo, useData } from "../store";
import { Button, WideButton } from "../ui/Button";
import { EditSet, ResultFields, RpeField, WeightField } from "../ui/EditSet";
import { ExerciseLog, SessionLog } from "../ui/ExerciseLog";
import { load, midSentence, repsPlan } from "../ui/format";
import { HeatBars } from "../ui/HeatBars";
import { TextField } from "../ui/inputs";
import { LiftTabs } from "../ui/LiftTabs";
import { Row, Stack } from "../ui/layout";
import { Panel, Stats, Tag } from "../ui/Panel";
import { BigNumber, RestTimer } from "../ui/RestTimer";
import { type Action, Screen } from "../ui/Screen";
import { Sheet } from "../ui/Sheet";
import { Text } from "../ui/Text";

const buzz = (kind: "tap" | "over") => {
	if (Platform.OS === "web") return;
	const run =
		kind === "tap"
			? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
			: Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
	run.catch(() => {});
};

/** Counts rest from saved times, so it survives a lock or restart. It runs until you start the next set. */
function useRest(rest: Rest | null) {
	const [now, setNow] = useState(Date.now);
	const endsAt = rest?.endsAt ?? 0;
	useEffect(() => {
		if (!endsAt) return;
		let over = endsAt <= Date.now();
		setNow(Date.now());
		const t = setInterval(() => {
			setNow(Date.now());
			if (!over && Date.now() >= endsAt) {
				over = true;
				buzz("over");
			}
		}, 250);
		return () => clearInterval(t);
	}, [endsAt]);
	return { left: Math.max(0, (endsAt - now) / 1000), over: Math.max(0, (now - endsAt) / 1000) };
}

/** What an all-out set says about your max. */
function maxNote(d: Data, s: SetLog) {
	if (isRampSet(d, s)) {
		if (s.reps < 1 || s.reps > 10) return null;
		return s.rpe === null || s.rpe < 7
			? "Pick an RPE. It's used to work out your max."
			: `Estimated max ${maxFromSet(s)} ${s.unit}`;
	}
	if (!s.amrap || s.reps < 1) return null;
	if (s.reps > 10) return "Too many reps to estimate a max from.";
	return `Estimated max ${roundTo(estimateMax(s.weight, s.reps), weightStep(s.unit))} ${s.unit}`;
}

type Props = { session: Session; exercises: Exercise[]; onLeave: () => void };
export function Workout({ session, onLeave }: { session: Session; onLeave: () => void }) {
	useEffect(() => {
		// Best effort: some browsers refuse, and that shouldn't interrupt a workout.
		const awake = activateKeepAwakeAsync("workout").catch(() => {});
		return () => void awake.then(() => deactivateKeepAwake("workout")).catch(() => {});
	}, []);
	const d = useData();
	const set = currentSet(d, session);
	const props = { session, exercises: sessionExercises(d, session.id), onLeave };
	return set ? <Lift set={set} {...props} /> : <Summary {...props} />;
}

function Lift({ session, set, exercises, onLeave }: Props & { set: SetLog }) {
	const d = useData();
	const canUndo = useCanUndo();
	const last = d.rest ? d.sets[d.rest.setId] : undefined;
	const { left, over } = useRest(d.rest);
	const [editing, setEditing] = useState<string | null>(null);
	const [swapping, setSwapping] = useState(false);
	const [looking, setLooking] = useState<number | null>(null);
	const screen = useWindowDimensions().height;
	const lastTap = useRef(0);

	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
	const slot = day && [day.secondary, ...day.extras].find((x) => x.key === set.slot);
	const round = cycle?.program.rounds[session.round];
	const testing = isFindingMaxes(cycle, session.round);
	const ramp = isRampSet(d, set);
	const pct = set.kind === "main" && !ramp ? round?.sets[set.idx]?.pct : undefined;
	const target = repsPlan(set);
	const light = isLightRound(cycle, session.round);
	const rpe = slot && `RPE ${targetRpe(slot, light).join("–")}`;
	// While resting, the set you just did stays open for correcting, even if it was another exercise.
	const resting = last !== undefined;
	const shown = looking ?? (resting ? last.ex : set.ex);
	const exercise = exercises.find((e) => e.ex === shown);
	const after = exercises.find((e) => e.ex !== set.ex && e.sets.some((x) => x.status === "pending"));
	const changing = resting && last.ex !== set.ex;

	const once = (work: () => void) => {
		// Only a double tap is ignored. Anything slower was meant, and undo covers the rest.
		if (Date.now() - lastTap.current < 250) return;
		lastTap.current = Date.now();
		buzz("tap");
		setLooking(null);
		work();
	};
	const pick = (ex: number) => {
		if (exercises.find((e) => e.ex === ex)?.sets.some((x) => x.status === "pending")) {
			setLooking(resting ? ex : null);
			act((x, now) => focusExercise(x, session.id, ex, now));
		} else setLooking(ex);
	};
	const past = cycle && day && slot && set.idx === 0 ? suggestSet(d, cycle, day.lift, slot, set.exercise, light) : null;
	const before =
		past?.last &&
		`Last time ${load(past.last.weight, past.last.reps)}${past.last.rpe ? `, RPE ${past.last.rpe}` : ""}.`;
	const note = !past
		? null
		: past.why === "guess"
			? "Your first time, so this weight is only a starting point."
			: past.why === "light"
				? `Light week.${before ? ` ${before}` : ""}`
				: past.why === "up"
					? `${before} You hit every rep, so go up.`
					: before;

	const start: Action = {
		label: changing ? `Start ${midSentence(set.exercise)}` : `Start set ${set.idx + 1}`,
		spokenLabel: "Start next set",
		icon: Play,
		pct,
		onPress: () => once(() => act(endRest)),
	};
	const top: Action = {
		label: "That's my top set",
		icon: Flag,
		onPress: () => once(() => actUndoable((x, now) => finishRamp(x, session.id, now))),
	};
	const canStop = ramp && set.idx > 0;
	// Once a set was hard, stopping is the main button. Going again is still one tap.
	const stopFirst = canStop && resting && !changing && (last.rpe ?? 0) >= TOP_SET_RPE[0];

	return (
		<>
			<Screen
				title={day?.name ?? "Workout"}
				note={testing ? "Finding your max" : `Round ${session.round + 1}`}
				back={{ icon: ArrowLeft, label: "Home", onPress: onLeave }}
				top={<LiftTabs exercises={exercises} current={shown} onPick={pick} />}
				main={
					resting
						? stopFirst
							? top
							: start
						: {
								label: "Done",
								icon: Check,
								pct,
								onPress: () => once(() => actUndoable((x, now) => completeSet(x, set.id, now))),
							}
				}
				others={[
					{ label: "Undo", icon: Undo2, onPress: undo, disabled: !canUndo },
					...(canStop
						? [stopFirst ? { ...start, label: "One more set", icon: undefined } : { ...top, icon: undefined }]
						: []),
					...(canStop
						? []
						: [
								{
									label: `Skip set ${set.idx + 1}`,
									spokenLabel: "Skip set",
									onPress: () => once(() => actUndoable((x, now) => skipSet(x, set.id, now))),
								},
								{
									label: after ? "Next lift" : "Finish",
									spokenLabel: after ? `Skip the rest and go to ${after.name}` : "Skip the rest and finish",
									onPress: () =>
										once(() =>
											actUndoable((x, now) =>
												after
													? focusExercise(skipExercise(x, session.id, set.ex, now), session.id, after.ex, now)
													: skipRemaining(x, session.id, now),
											),
										),
								},
							]),
				]}
			>
				{looking !== null && exercise ? (
					<ExerciseLog exercise={exercise} onPick={setEditing} />
				) : resting && d.rest ? (
					<>
						<Panel>
							<RestTimer left={left} over={over} total={d.rest.total} />
							<Row>
								<Stack gap="xs">
									<Text variant="small" soft>
										{changing
											? `Up next: ${midSentence(set.exercise)}${rpe ? `, ${rpe}` : ""}`
											: `Up next: set ${set.idx + 1}${rpe ? `, ${rpe}` : ""}`}
									</Text>
									<Text variant="number">{load(set.weight, target)}</Text>
								</Stack>
								{slot ? (
									<Button
										compact
										icon={Repeat2}
										label="Swap"
										spokenLabel="Swap exercise"
										onPress={() => setSwapping(true)}
									/>
								) : pct ? (
									<Tag pct={pct}>{`${Math.round(pct * 100)}% of max`}</Tag>
								) : null}
							</Row>
						</Panel>
						<Panel
							title={
								changing ? `You did ${midSentence(last.exercise)}, set ${last.idx + 1}` : `You did set ${last.idx + 1}`
							}
							note={maxNote(d, last) ?? undefined}
						>
							<ResultFields id={last.id} />
							<RpeField id={last.id} />
						</Panel>
					</>
				) : (
					<Panel
						title={ramp ? `Set ${set.idx + 1}` : `Set ${set.idx + 1} of ${exercise?.sets.length ?? 0}`}
						side={pct ? <Tag pct={pct}>{`${Math.round(pct * 100)}% of max`}</Tag> : rpe ? <Tag>{rpe}</Tag> : undefined}
					>
						<Stack gap="xs">
							<BigNumber
								value={set.weight ? String(set.weight) : "Bodyweight"}
								unit={set.weight ? set.unit : ""}
								label={`${set.weight || "Bodyweight"}${set.weight ? ` ${set.unit}` : ""} × ${target}`}
							/>
							<Text variant="title" plain>{`${target} ${target === "1" ? "rep" : "reps"}`}</Text>
						</Stack>
						{ramp ? (
							<>
								<Text>Work up to a hard set of 3, about RPE 8 or 9. Then stop.</Text>
								<WeightField id={set.id} />
							</>
						) : null}
						{set.amrap || note ? (
							<Stack gap="xs">
								{set.amrap ? <Text>As many good reps as you can. Stop before one fails.</Text> : null}
								{note ? <Text soft>{note}</Text> : null}
							</Stack>
						) : null}
						{slot ? (
							<Row>
								<Button compact icon={Repeat2} label="Swap exercise" onPress={() => setSwapping(true)} />
							</Row>
						) : null}
					</Panel>
				)}
				{looking === null && exercise ? (
					<Panel>
						<HeatBars
							onPick={setEditing}
							height={
								exercise.kind !== "main" || testing ? 40 : resting ? 72 : Math.max(72, Math.min(200, screen - 690))
							}
							bars={exercise.sets.map((s) => {
								const logged = s.status !== "pending";
								return {
									id: s.id,
									pct: s.kind === "main" && !testing ? round?.sets[s.idx]?.pct : undefined,
									weight: s.weight,
									reps: s.status === "done" ? s.reps : repsPlan(s),
									state:
										s.status === "done"
											? "done"
											: s.status === "skipped"
												? "skipped"
												: s.id === set.id && !resting
													? "now"
													: "todo",
									label: logged
										? `Set ${s.idx + 1}, ${s.status === "done" ? load(s.weight, s.reps) : "skipped"}. Edit`
										: `Set ${s.idx + 1}, ${load(s.weight, repsPlan(s))}`,
								};
							})}
						/>
					</Panel>
				) : null}
			</Screen>
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
			{swapping && slot ? (
				<Swap
					options={slot.options.map((x) => x.name)}
					current={set.exercise}
					onClose={() => setSwapping(false)}
					onPick={(name) => {
						actUndoable((x, now) => swapExercise(x, session.id, set.ex, name, now));
						setSwapping(false);
					}}
				/>
			) : null}
		</>
	);
}

type SwapProps = { options: string[]; current: string; onPick: (name: string) => void; onClose: () => void };
function Swap({ options, current, onPick, onClose }: SwapProps) {
	const [own, setOwn] = useState("");
	return (
		<Sheet title="Swap for" onClose={onClose}>
			{options
				.filter((x) => x !== current)
				.map((x) => (
					<WideButton key={x} label={x} onPress={() => onPick(x)} />
				))}
			<Row>
				<TextField label="Another exercise" placeholder="Something else" value={own} onChange={setOwn} />
				<Button compact label="Use" onPress={() => own.trim() && onPick(own.trim())} />
			</Row>
		</Sheet>
	);
}

function Summary({ session, exercises, onLeave }: Props) {
	const d = useData();
	const canUndo = useCanUndo();
	const day = d.cycles[session.cycleId]?.program.days[session.day];
	const all = exercises.flatMap((e) => e.sets);
	const done = all.filter((s) => s.status === "done");
	const mainDone = done.some((s) => s.kind === "main");
	const last = done.reduce<SetLog | null>((m, s) => (!m || (s.doneAt ?? 0) > (m.doneAt ?? 0) ? s : m), null);
	const extras = day?.extras.filter((x) => !exercises.some((e) => e.slot === x.key)) ?? [];
	const best = done
		.filter((s) => s.amrap && s.reps <= 10)
		.sort((x, y) => estimateMax(y.weight, y.reps) - estimateMax(x.weight, x.reps))[0];
	const finish = () => {
		act((x, now) => finishSession(x, session.id, now));
		clearUndo();
		onLeave();
	};
	const minutes = last ? Math.max(1, Math.round(trainingMs(session, done) / 60_000)) : 0;
	const volume = done.reduce((sum, s) => sum + s.weight * s.reps, 0);
	const cycle = d.cycles[session.cycleId];
	const testing = isFindingMaxes(cycle, session.round);
	const tested = testing && cycle && day ? topSet(d, cycle, day.lift) : null;
	const max = tested
		? maxFromSet(tested)
		: best
			? roundTo(estimateMax(best.weight, best.reps), weightStep(best.unit))
			: null;
	const note = !done.length
		? "Nothing logged, so finishing won't save this workout."
		: !mainDone
			? `No ${day?.name.toLowerCase()} sets done, so this workout stays next.`
			: undefined;
	return (
		<Screen
			title={done.length ? "Workout done" : "Nothing logged"}
			note={note ?? (testing ? `${day?.name}, finding your max` : `${day?.name}, round ${session.round + 1}`)}
			main={{ label: "Finish workout", icon: Check, onPress: finish }}
			others={[{ label: "Undo", icon: Undo2, onPress: undo, disabled: !canUndo }]}
		>
			{done.length ? (
				<Stats
					items={[
						{ label: done.length === 1 ? "Set" : "Sets", value: String(done.length) },
						{ label: `Total ${done[0]?.unit ?? ""}`, value: volume.toLocaleString() },
						max
							? { label: "Est. max", value: String(max) }
							: { label: minutes === 1 ? "Minute" : "Minutes", value: String(minutes) },
					]}
				/>
			) : null}
			{last ? (
				<Panel title={`Last set: ${midSentence(last.exercise)}`}>
					<ResultFields id={last.id} />
					<RpeField id={last.id} />
				</Panel>
			) : null}
			<SessionLog sessionId={session.id} />
			{done.length && extras.length ? (
				<Panel
					title="Add an accessory"
					note={`${isLightRound(d.cycles[session.cycleId], session.round) ? "Two" : "Three"} sets each.`}
				>
					{extras.map((x) => (
						<WideButton
							key={x.key}
							icon={Plus}
							label={preferredExercise(d, x)}
							onPress={() => actUndoable((y, now) => addExtra(y, session.id, x.key, now))}
						/>
					))}
				</Panel>
			) : null}
		</Screen>
	);
}
