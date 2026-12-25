import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { ArrowLeft, Check, Play, Plus, Repeat2, Undo2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";
import * as a from "../engine/actions";
import { estimateMax, increment, roundTo } from "../engine/maths";
import {
	currentSet,
	type Exercise,
	exercisesOf,
	isLight,
	preferredExercise,
	prefill,
	reserveFor,
} from "../engine/query";
import type { Rest, Session, SetLog } from "../engine/types";
import { act, actUndoable, clearUndo, undo, useCanUndo, useData } from "../store";
import { Button, Panel, Row, Screen, Sheet, Stack, Stats, T, Tag, TextField, WideButton } from "../ui/core";
import { DidFields, EditSet, EffortField } from "../ui/EditSet";
import { ExerciseLog, HeatBars, Hero, LiftTabs, load, midSentence, RestTimer, repsPlan, SessionLog } from "../ui/log";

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
function maxNote(s: SetLog) {
	if (!s.amrap || s.reps < 1) return null;
	if (s.reps > 10) return "Too many reps to estimate a max from.";
	return `Estimated max ${roundTo(estimateMax(s.weight, s.reps), increment(s.unit))} ${s.unit}`;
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
	const props = { session, exercises: exercisesOf(d, session.id), onLeave };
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
	const pct = set.kind === "main" ? round?.sets[set.idx]?.pct : undefined;
	const target = repsPlan(set);
	const light = isLight(cycle, session.round);
	const reserve = slot && reserveFor(slot, light);
	const rpe = reserve && `RPE ${10 - reserve[1]}–${10 - reserve[0]}`;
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
			act((x, now) => a.focusExercise(x, session.id, ex, now));
		} else setLooking(ex);
	};
	const past = cycle && day && slot && set.idx === 0 ? prefill(d, cycle, day.lift, slot, set.exercise, light) : null;
	const note =
		past?.why === "guess"
			? "First time, so this weight is a guess. Rate the set and the next one adjusts."
			: past?.why === "up"
				? "Up from last time. You had more in you."
				: past?.why === "down"
					? "Down a little. Last time was harder than planned."
					: past?.why === "light"
						? "Light week, so take it easy."
						: past?.why === "last"
							? "Same as last time."
							: null;

	return (
		<>
			<Screen
				title={day?.name ?? "Workout"}
				note={`Round ${session.round + 1}`}
				back={{ icon: ArrowLeft, label: "Home", onPress: onLeave }}
				top={<LiftTabs exercises={exercises} current={shown} onPick={pick} />}
				main={
					resting
						? {
								label: changing ? `Start ${midSentence(set.exercise)}` : `Start set ${set.idx + 1}`,
								hint: "Start next set",
								icon: Play,
								pct,
								onPress: () => once(() => act(a.endRest)),
							}
						: {
								label: "Done",
								icon: Check,
								pct,
								onPress: () => once(() => actUndoable((x, now) => a.completeSet(x, set.id, now))),
							}
				}
				others={[
					{ label: "Undo", icon: Undo2, onPress: undo, disabled: !canUndo },
					{
						label: `Skip set ${set.idx + 1}`,
						hint: "Skip set",
						onPress: () => once(() => actUndoable((x, now) => a.skipSet(x, set.id, now))),
					},
					{
						label: after ? "Next lift" : "Finish",
						hint: after ? `Skip the rest and go to ${after.name}` : "Skip the rest and finish",
						onPress: () =>
							once(() =>
								actUndoable((x, now) =>
									after
										? a.focusExercise(a.skipExercise(x, session.id, set.ex, now), session.id, after.ex, now)
										: a.skipRemaining(x, session.id, now),
								),
							),
					},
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
									<T as="small" soft>
										{changing
											? `Up next: ${midSentence(set.exercise)}${rpe ? `, ${rpe}` : ""}`
											: `Up next: set ${set.idx + 1}${rpe ? `, ${rpe}` : ""}`}
									</T>
									<T as="load">{load(set.weight, target)}</T>
								</Stack>
								{slot ? (
									<Button hug icon={Repeat2} label="Swap" hint="Swap exercise" onPress={() => setSwapping(true)} />
								) : pct ? (
									<Tag pct={pct}>{`${Math.round(pct * 100)}% of max`}</Tag>
								) : null}
							</Row>
						</Panel>
						<Panel
							title={
								changing ? `You did ${midSentence(last.exercise)}, set ${last.idx + 1}` : `You did set ${last.idx + 1}`
							}
							note={maxNote(last) ?? "Saved. Change it if it went differently."}
						>
							<DidFields id={last.id} />
							<EffortField id={last.id} />
						</Panel>
					</>
				) : (
					<Panel
						title={`Set ${set.idx + 1} of ${exercise?.sets.length ?? 0}`}
						side={pct ? <Tag pct={pct}>{`${Math.round(pct * 100)}% of max`}</Tag> : rpe ? <Tag>{rpe}</Tag> : undefined}
					>
						<Stack gap="xs">
							<Hero
								value={set.weight ? String(set.weight) : "Bodyweight"}
								unit={set.weight ? set.unit : ""}
								label={`${set.weight || "Bodyweight"}${set.weight ? ` ${set.unit}` : ""} × ${target}`}
							/>
							<T as="title" plain>{`${target} ${target === "1" ? "rep" : "reps"}`}</T>
						</Stack>
						{slot || set.amrap || note ? (
							<Stack gap="xs">
								{reserve ? <T>{`Stop with ${reserve[0]} to ${reserve[1]} reps left.`}</T> : null}
								{set.amrap ? <T>As many good reps as you can. Stop before one fails.</T> : null}
								{note ? <T soft>{note}</T> : null}
							</Stack>
						) : null}
						{slot ? (
							<Row>
								<Button hug icon={Repeat2} label="Swap exercise" onPress={() => setSwapping(true)} />
							</Row>
						) : null}
					</Panel>
				)}
				{looking === null && exercise ? (
					<Panel>
						<HeatBars
							tall={exercise.kind !== "main" ? 40 : resting ? 72 : Math.max(72, Math.min(200, screen - 690))}
							bars={exercise.sets.map((s) => {
								const logged = s.status !== "pending";
								return {
									id: s.id,
									pct: s.kind === "main" ? round?.sets[s.idx]?.pct : undefined,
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
									onPress: logged ? () => setEditing(s.id) : undefined,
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
						actUndoable((x, now) => a.swapExercise(x, session.id, set.ex, name, now));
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
				<Button hug label="Use" onPress={() => own.trim() && onPick(own.trim())} />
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
		act((x, now) => a.finishSession(x, session.id, now));
		clearUndo();
		onLeave();
	};
	const minutes = last ? Math.max(1, Math.round(((last.doneAt ?? session.startedAt) - session.startedAt) / 60_000)) : 0;
	const volume = done.reduce((sum, s) => sum + s.weight * s.reps, 0);
	const max = best ? roundTo(estimateMax(best.weight, best.reps), increment(best.unit)) : null;
	const note = !done.length
		? "Nothing logged, so finishing won't save this workout."
		: !mainDone
			? `No ${day?.name.toLowerCase()} sets done, so this workout stays next.`
			: undefined;
	return (
		<Screen
			title={done.length ? "Workout done" : "Nothing logged"}
			note={note ?? `${day?.name}, round ${session.round + 1}`}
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
				<Panel title={`Last set: ${midSentence(last.exercise)}`} note="Saved. Change it if it went differently.">
					<DidFields id={last.id} />
					<EffortField id={last.id} />
				</Panel>
			) : null}
			<SessionLog sessionId={session.id} />
			{done.length && extras.length ? (
				<Panel
					title="Add an accessory"
					note={`${isLight(d.cycles[session.cycleId], session.round) ? "Two" : "Three"} sets each.`}
				>
					{extras.map((x) => (
						<WideButton
							key={x.key}
							icon={Plus}
							label={preferredExercise(d, x)}
							onPress={() => actUndoable((y, now) => a.addExtra(y, session.id, x.key, now))}
						/>
					))}
				</Panel>
			) : null}
		</Screen>
	);
}
