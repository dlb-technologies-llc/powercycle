import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import * as a from "../engine/actions";
import { estimateMax, increment, roundTo } from "../engine/maths";
import { currentSet, type Exercise, exercisesOf, preferredExercise, prefill } from "../engine/query";
import type { Rest, Session, SetLog } from "../engine/types";
import { act, actUndoable, clearUndo, undo, useCanUndo, useData } from "../store";
import { Button, Row, Screen, Section, Sheet, Stack, T, TextField, WideButton } from "../ui/core";
import { DidFields, EditSet } from "../ui/EditSet";
import { clock, LiftTabs, load, midSentence, RestTimer, SessionLog, SetTable } from "../ui/log";

const buzz = (kind: "tap" | "over") => {
	if (Platform.OS === "web") return;
	const run =
		kind === "tap"
			? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
			: Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
	run.catch(() => {});
};

/** Rest left, and time since the last set. Both come from saved times, so they survive a lock or restart. */
function useRest(rest: Rest | null, since: number | null) {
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
	return { left: Math.max(0, (endsAt - now) / 1000), sinceLast: since ? Math.max(0, (now - since) / 1000) : null };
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
	const { left, sinceLast } = useRest(d.rest, last?.doneAt ?? null);
	const [editing, setEditing] = useState<string | null>(null);
	const [swapping, setSwapping] = useState(false);
	const [looking, setLooking] = useState<number | null>(null);
	const lastTap = useRef(0);

	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
	const slot = day && [day.secondary, ...day.extras].find((x) => x.key === set.slot);
	const pct = set.kind === "main" ? cycle?.program.rounds[session.round]?.sets[set.idx]?.pct : undefined;
	// While resting, the set you just did stays open for correcting, even if it was another exercise.
	const resting = left > 0 && last !== undefined;
	const shown = looking ?? (resting ? last.ex : set.ex);
	const exercise = exercises.find((e) => e.ex === shown);
	const after = exercises.find((e) => e.ex !== set.ex && e.sets.some((x) => x.status === "pending"));
	const changing = resting && last.ex !== set.ex;

	const once = (work: () => void) => {
		// Ignore a bounce: nobody does a set in under a second.
		if (Date.now() - lastTap.current < 900) return;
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
	const past = cycle && day && slot && set.idx === 0 ? prefill(d, cycle, day.lift, slot, set.exercise) : null;
	const note =
		past?.why === "guess"
			? "First time, so this is an estimate. Record what you use and it becomes your number."
			: past?.why === "up"
				? "Up from last time. You hit every rep."
				: past?.why === "last"
					? "Same as last time."
					: null;

	return (
		<>
			<Screen
				top={<LiftTabs exercises={exercises} current={shown} onPick={pick} />}
				foot={
					resting && d.rest ? (
						<RestTimer left={left} total={d.rest.total}>
							<Button
								hug
								label="+30 s"
								hint="Add 30 seconds of rest"
								onPress={() => act((x, now) => a.extendRest(x, 30, now))}
							/>
						</RestTimer>
					) : last && sinceLast !== null ? (
						<T soft>{`Rest over. ${clock(sinceLast)} since your last set.`}</T>
					) : null
				}
				main={
					resting
						? {
								label: changing ? `Start ${midSentence(set.exercise)}` : `Start set ${set.idx + 1}`,
								hint: "Start next set",
								onPress: () => once(() => act(a.endRest)),
							}
						: { label: "Done", onPress: () => once(() => actUndoable((x, now) => a.completeSet(x, set.id, now))) }
				}
				others={[
					canUndo ? { label: "Undo", onPress: undo } : { label: "Home", onPress: onLeave },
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
				{exercise ? (
					<SetTable
						sets={exercise.sets}
						onPick={setEditing}
						nextId={resting ? set.id : undefined}
						openId={resting ? last.id : set.id}
						open={
							resting ? (
								<>
									<DidFields id={last.id} />
									<T soft={!maxNote(last)}>{maxNote(last) ?? "Change this if the set went differently."}</T>
								</>
							) : (
								<>
									<T as="load">{`${set.weight || "Bodyweight"}${set.weight ? ` ${set.unit}` : ""} × ${slot ? `${set.planReps}–${set.planRepsMax}` : `${set.planReps}${set.amrap ? "+" : ""}`}`}</T>
									<T>
										{slot
											? `Stop ${slot.reserve[0]} to ${slot.reserve[1]} reps short of failure.`
											: `${Math.round((pct ?? 0) * 100)}% of your max.${set.amrap ? " As many good reps as you can." : ""}`}
									</T>
									{note ? <T soft>{note}</T> : null}
									{slot ? (
										<Row>
											<Button hug label="Swap exercise" onPress={() => setSwapping(true)} />
										</Row>
									) : null}
								</>
							)
						}
					/>
				) : null}
				{changing && shown === last.ex ? (
					<T>{`Next: ${midSentence(set.exercise)}, ${load(set.weight, `${set.planReps}${set.planRepsMax > set.planReps ? `–${set.planRepsMax}` : ""}`)}`}</T>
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
	const note = !done.length
		? "Finishing now won't save this workout."
		: !mainDone
			? `No ${day?.name.toLowerCase()} sets done, so this workout stays next.`
			: best
				? maxNote(best)
				: null;
	return (
		<Screen
			title={done.length ? `${done.length} ${done.length === 1 ? "set" : "sets"} done` : "Nothing logged"}
			note={note ?? undefined}
			main={{ label: "Finish workout", onPress: finish }}
			others={canUndo ? [{ label: "Undo", onPress: undo }] : []}
		>
			{last ? (
				<Section title={`Your last set: ${midSentence(last.exercise)}, set ${last.idx + 1}`}>
					<DidFields id={last.id} />
				</Section>
			) : null}
			<SessionLog sessionId={session.id} />
			{done.length && extras.length ? (
				<Section title="Add an accessory" note="Three sets each.">
					<Stack>
						{extras.map((x) => (
							<WideButton
								key={x.key}
								label={`Add ${midSentence(preferredExercise(d, x))}`}
								onPress={() => actUndoable((y, now) => a.addExtra(y, session.id, x.key, now))}
							/>
						))}
					</Stack>
				</Section>
			) : null}
		</Screen>
	);
}
