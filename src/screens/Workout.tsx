import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";
import * as a from "../engine/actions";
import { estimateMax, increment, roundTo } from "../engine/maths";
import { currentSet, type Exercise, exercisesOf, preferredExercise, prefill } from "../engine/query";
import type { Lift as LiftName, Rest, Session, SetLog } from "../engine/types";
import { act, actUndoable, clearUndo, undo, useCanUndo, useData } from "../store";
import {
	Button,
	Fill,
	Row,
	Screen,
	Section,
	Sheet,
	Stack,
	Stepper,
	T,
	TextField,
	TextLink,
	Timer,
	ToneProvider,
	WideButton,
} from "../ui/core";
import { EditSet } from "../ui/EditSet";
import { LoadedBar, plateText } from "../ui/plates";
import { SessionSets } from "../ui/SessionSets";
import { lifts, liftTone, restTone } from "../ui/theme";
import { GoodLift, LiftTabs, midSentence, RestFill } from "../ui/training";

const buzz = (kind: "tap" | "over") => {
	if (Platform.OS === "web") return;
	const run =
		kind === "tap"
			? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
			: Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
	run.catch(() => {});
};

/** Seconds left, counted from the saved end time so it's right after a lock or restart. */
function useRest(rest: Rest | null) {
	const [now, setNow] = useState(Date.now);
	const endsAt = rest?.endsAt ?? 0;
	useEffect(() => {
		if (endsAt <= Date.now()) return;
		setNow(Date.now());
		const t = setInterval(() => {
			setNow(Date.now());
			if (Date.now() >= endsAt) {
				clearInterval(t);
				buzz("over");
			}
		}, 250);
		return () => clearInterval(t);
	}, [endsAt]);
	return Math.max(0, (endsAt - now) / 1000);
}
const clock = (sec: number) => `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, "0")}`;

export function Workout({ session, onLeave }: { session: Session; onLeave: () => void }) {
	useEffect(() => {
		// Best effort: some browsers refuse, and that shouldn't interrupt a workout.
		const awake = activateKeepAwakeAsync("workout").catch(() => {});
		return () => void awake.then(() => deactivateKeepAwake("workout")).catch(() => {});
	}, []);
	const d = useData();
	const set = currentSet(d, session);
	const exercises = exercisesOf(d, session.id);
	const lift = d.cycles[session.cycleId]?.program.days[session.day]?.lift ?? "squat";
	return set ? (
		<Lift session={session} set={set} exercises={exercises} lift={lift} onLeave={onLeave} />
	) : (
		<ToneProvider tone={liftTone(lift)}>
			<Summary session={session} exercises={exercises} lift={lift} onLeave={onLeave} />
		</ToneProvider>
	);
}

type LiftProps = { session: Session; set: SetLog; exercises: Exercise[]; lift: LiftName; onLeave: () => void };
function Lift({ session, set, exercises, lift, onLeave }: LiftProps) {
	const d = useData();
	const canUndo = useCanUndo();
	const left = useRest(d.rest);
	const roomy = useWindowDimensions().height >= 700;
	const [editing, setEditing] = useState<string | null>(null);
	const [swapping, setSwapping] = useState(false);
	const lastTap = useRef(0);

	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
	const slot = day && [day.secondary, ...day.extras].find((x) => x.key === set.slot);
	const barbell = set.kind === "main" || !!slot?.options.find((x) => x.name === set.exercise)?.barbell;
	const last = d.rest ? d.sets[d.rest.setId] : undefined;
	const resting = left > 0;
	const after = exercises.find((e) => e.ex !== set.ex && e.sets.some((x) => x.status === "pending"));
	const why = cycle && slot && day && set.idx === 0 ? prefill(d, cycle, day.lift, slot, set.exercise).why : null;
	const settings = { ...d.settings, unit: set.unit };
	const pct = set.kind === "main" ? cycle?.program.rounds[session.round]?.sets[set.idx]?.pct : undefined;

	const done = () => {
		// Ignore a bounce: nobody does a set in under a second.
		if (Date.now() - lastTap.current < 900) return;
		lastTap.current = Date.now();
		buzz("tap");
		actUndoable((x, now) => a.completeSet(x, set.id, now));
	};
	const estimate = roundTo(estimateMax(set.weight, set.reps), increment(set.unit));
	const target = slot
		? `${set.planReps} to ${set.planRepsMax} reps, stopping ${slot.reserve[0]} to ${slot.reserve[1]} short of failure`
		: `${Math.round((pct ?? 0) * 100)}% of your max, ${set.planReps}${set.amrap ? " or more" : ""} ${set.planReps === 1 && !set.amrap ? "rep" : "reps"}`;
	const note = set.amrap
		? set.reps > 10
			? "Too many reps to estimate a max from"
			: `${set.reps} ${set.reps === 1 ? "rep" : "reps"} here puts your max at ${estimate} ${set.unit}`
		: why === "guess"
			? "A first guess. Change it and it sticks."
			: why === "up"
				? "Up from last time. You hit every rep."
				: why === "last"
					? "Same as last time"
					: null;

	return (
		<ToneProvider tone={resting ? restTone(lift) : liftTone(lift)}>
			<Screen
				spread
				behind={resting && d.rest ? <RestFill recovered={1 - left / d.rest.total} color={lifts[lift].bright} /> : null}
				top={
					<LiftTabs
						exercises={exercises}
						current={set}
						onPick={(ex) => act((x, now) => a.focusExercise(x, session.id, ex, now))}
					/>
				}
				main={{ label: `Done, ${set.weight ? `${set.weight} × ` : ""}${set.reps}`, hint: "Done", onPress: done }}
				others={[
					canUndo ? { label: "Undo", onPress: undo } : { label: "Home", onPress: onLeave },
					{ label: "Skip set", onPress: () => actUndoable((x, now) => a.skipSet(x, set.id, now)) },
					{
						label: after ? "Next lift" : "Finish",
						hint: after ? `Skip the rest and go to ${after.name}` : "Skip the rest and finish",
						onPress: () =>
							actUndoable((x, now) =>
								after
									? a.focusExercise(a.skipExercise(x, session.id, set.ex, now), session.id, after.ex, now)
									: a.skipRemaining(x, session.id, now),
							),
					},
				]}
			>
				<Row>
					<Fill>
						{d.rest ? (
							<Timer>{resting ? clock(left) : "Go"}</Timer>
						) : (
							<T as="heading">{`Set ${set.idx + 1} of ${exercises.find((e) => e.ex === set.ex)?.sets.length}`}</T>
						)}
						{last ? (
							<TextLink onPress={() => setEditing(last.id)}>
								<T>
									{`Last set ${last.weight || "bodyweight"} × ${last.reps}  `}
									<T as="strong" underline>
										Fix
									</T>
								</T>
							</TextLink>
						) : null}
					</Fill>
					{resting ? (
						<Button
							hug
							label="+30 s"
							hint="Add 30 seconds of rest"
							onPress={() => act((x, now) => a.extendRest(x, 30, now))}
						/>
					) : slot ? (
						<Button hug label="Swap lift" onPress={() => setSwapping(true)} />
					) : null}
				</Row>

				<Stack key={set.id} gap="xs">
					<Stepper
						size="hero"
						label="weight"
						unit={set.unit}
						value={set.weight}
						step={increment(set.unit)}
						onChange={(weight) => act((x, now) => a.editSet(x, set.id, { weight }, now))}
					/>
					<Stepper
						size="large"
						label="reps"
						unit={set.reps === 1 ? "rep" : "reps"}
						whole
						value={set.reps}
						step={1}
						onChange={(reps) => act((x, now) => a.editSet(x, set.id, { reps }, now))}
					/>
					<T center>{target}</T>
					{note ? (
						<T center as="strong">
							{note}
						</T>
					) : null}
				</Stack>

				{barbell ? (
					<Stack>
						<LoadedBar weight={set.weight} settings={settings} size={roomy ? 116 : 92} />
						<T as="strong">{plateText(set.weight, settings, last && last.ex === set.ex ? last.weight : null)}</T>
					</Stack>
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
		</ToneProvider>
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

function Summary({ session, exercises, lift, onLeave }: Omit<LiftProps, "set">) {
	const d = useData();
	const canUndo = useCanUndo();
	const day = d.cycles[session.cycleId]?.program.days[session.day];
	const all = exercises.flatMap((e) => e.sets);
	const count = all.filter((s) => s.status === "done").length;
	const mainDone = all.some((s) => s.kind === "main" && s.status === "done");
	const extras = day?.extras.filter((x) => !exercises.some((e) => e.slot === x.key)) ?? [];
	const finish = () => {
		act((x, now) => a.finishSession(x, session.id, now));
		clearUndo();
		onLeave();
	};
	return (
		<Screen
			title={count ? `${count} ${count === 1 ? "set" : "sets"} done` : "Nothing logged"}
			main={{ label: "Finish workout", onPress: finish }}
			others={canUndo ? [{ label: "Undo", onPress: undo }] : []}
		>
			{mainDone ? <GoodLift color={lifts[lift].bright} /> : null}
			<T>
				{!count
					? "Finishing now won't save this workout."
					: mainDone
						? "That's the work that counts. You can stop here."
						: `No ${day?.name.toLowerCase()} sets done, so this workout stays next.`}
			</T>
			<SessionSets sessionId={session.id} />
			{count && extras.length ? (
				<Section title="Got more in you?" note="Three sets each">
					{extras.map((x) => (
						<WideButton
							key={x.key}
							label={`Add ${midSentence(preferredExercise(d, x))}`}
							onPress={() => actUndoable((y, now) => a.addExtra(y, session.id, x.key, now))}
						/>
					))}
				</Section>
			) : null}
		</Screen>
	);
}
