import { ArrowLeft, Check, Flag, Play, Undo2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";
import { buzzRestOver, buzzTap } from "../device/haptics";
import { findSlot, isFindingMaxes, isLightRound, targetRpe } from "../engine/cycle";
import { isRampSet, TOP_SET_RPE } from "../engine/maxes";
import { endRest } from "../engine/rest";
import { type Exercise, focusExercise, sessionExercises } from "../engine/session";
import { completeSet, finishRamp, skipExercise, skipRemaining, skipSet } from "../engine/sets";
import { minutesLeft } from "../engine/time-estimate";
import type { Rest, Session, SetLog } from "../engine/types";
import { act, actUndoable, undo, useCanUndo, useData } from "../store";
import { EditSet } from "../ui/EditSet";
import { ExerciseLog } from "../ui/ExerciseLog";
import { load, midSentence, repsPlan } from "../ui/format";
import { type Bar, HeatBars } from "../ui/HeatBars";
import { LiftTabs } from "../ui/LiftTabs";
import { Panel } from "../ui/Panel";
import { type Action, Screen } from "../ui/Screen";
import { WorkoutResting } from "./WorkoutResting";
import { WorkoutSetPanel } from "./WorkoutSetPanel";
import { WorkoutSwap } from "./WorkoutSwap";

/** Buzzes once when rest is over, without redrawing anything. */
function useRestOverBuzz(rest: Rest | null) {
	const endsAt = rest?.endsAt ?? 0;
	useEffect(() => {
		const left = endsAt - Date.now();
		if (left <= 0) return;
		const timer = setTimeout(buzzRestOver, left);
		return () => clearTimeout(timer);
	}, [endsAt]);
}

/** Runs a tap on a set, unless it's the second half of a double tap. Anything slower was meant, and undo covers the rest. */
function useSetTap() {
	const lastTap = useRef(0);
	return (work: () => void) => {
		if (Date.now() - lastTap.current < 250) return;
		lastTap.current = Date.now();
		buzzTap();
		work();
	};
}

const hasSetsLeft = (exercise: Exercise) => exercise.sets.some((s) => s.status === "pending");

/** A set as a bar. `current` is the one to do right now, if you're not resting. */
function setBar(set: SetLog, current: string | null, pct: number | undefined): Bar {
	const isDone = set.status === "done";
	const result = isDone ? load(set.weight, set.reps) : "skipped";
	return {
		id: set.id,
		pct,
		weight: set.weight,
		reps: isDone ? set.reps : repsPlan(set),
		state: set.status !== "pending" ? set.status : set.id === current ? "now" : "todo",
		label:
			set.status === "pending"
				? `Set ${set.idx + 1}, ${load(set.weight, repsPlan(set))}`
				: `Set ${set.idx + 1}, ${result}. Edit`,
	};
}

/** Lifting and resting. Everything on screen, buttons included, is about the same exercise. */
export function WorkoutLift({ session, set, onLeave }: { session: Session; set: SetLog; onLeave: () => void }) {
	const d = useData();
	const canUndo = useCanUndo();
	const screenHeight = useWindowDimensions().height;
	const tapSet = useSetTap();
	const [editing, setEditing] = useState<string | null>(null);
	const [isSwapping, setIsSwapping] = useState(false);
	/** The exercise you chose to look at. Null follows the workout. */
	const [picked, setPicked] = useState<number | null>(null);
	useRestOverBuzz(d.rest);

	const exercises = sessionExercises(d, session.id);
	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
	const mainPlan = cycle?.program.rounds[session.round]?.sets;
	const slot = findSlot(cycle, session, set.slot);
	const isFindingMax = isFindingMaxes(cycle, session.round);
	const isRamp = isRampSet(d, set);
	const pctOf = (s: SetLog) => (s.kind === "main" && !isFindingMax ? mainPlan?.[s.idx]?.pct : undefined);
	const pct = pctOf(set);
	const rpe = slot && `RPE ${targetRpe(slot, isLightRound(cycle, session.round)).join("–")}`;

	const last = d.rest ? d.sets[d.rest.setId] : undefined;
	const isNewExercise = !!last && last.ex !== set.ex;
	const lookingBackAt = exercises.find((e) => e.ex === picked && !hasSetsLeft(e));
	// While resting, the set you just did stays open for correcting, even if it was another exercise.
	const shown = lookingBackAt?.ex ?? (last && picked === null ? last.ex : set.ex);
	const exercise = exercises.find((e) => e.ex === shown);
	const nextExercise = exercises.find((e) => e.ex !== set.ex && hasSetsLeft(e));

	const pick = (ex: number) => {
		setPicked(ex === last?.ex ? null : ex);
		if (exercises.some((e) => e.ex === ex && hasSetsLeft(e))) act((x, now) => focusExercise(x, session.id, ex, now));
	};
	const tapAndFollow = (work: () => void) =>
		tapSet(() => {
			setPicked(null);
			work();
		});

	const done: Action = {
		label: "Done",
		icon: Check,
		pct,
		onPress: () => tapAndFollow(() => actUndoable((x, now) => completeSet(x, set.id, now))),
	};
	const start: Action = {
		label: isNewExercise ? `Start ${midSentence(set.exercise)}` : `Start set ${set.idx + 1}`,
		spokenLabel: "Start next set",
		icon: Play,
		pct,
		onPress: () => tapAndFollow(() => act(endRest)),
	};
	const nameTopSet: Action = {
		label: "That's my top set",
		icon: Flag,
		onPress: () => tapAndFollow(() => actUndoable((x, now) => finishRamp(x, session.id, now))),
	};
	const undoLast: Action = {
		label: "Undo",
		icon: Undo2,
		disabled: !canUndo,
		onPress: () => {
			setPicked(null);
			undo();
		},
	};
	const skipOne: Action = {
		label: `Skip set ${set.idx + 1}`,
		spokenLabel: "Skip set",
		onPress: () => tapAndFollow(() => actUndoable((x, now) => skipSet(x, set.id, now))),
	};
	const skipRest: Action = nextExercise
		? {
				label: "Next lift",
				spokenLabel: `Skip the rest and go to ${nextExercise.name}`,
				onPress: () =>
					tapAndFollow(() =>
						actUndoable((x, now) =>
							focusExercise(skipExercise(x, session.id, set.ex, now), session.id, nextExercise.ex, now),
						),
					),
			}
		: {
				label: "Finish",
				spokenLabel: "Skip the rest and finish",
				onPress: () => tapAndFollow(() => actUndoable((x, now) => skipRemaining(x, session.id, now))),
			};

	const minutes = minutesLeft(d, session.id);
	const actions = (): { main: Action; others: Action[] } => {
		// Looking back changes nothing, so the only thing to do is return.
		if (lookingBackAt)
			return {
				main: { label: `Back to ${midSentence(set.exercise)}, set ${set.idx + 1}`, onPress: () => setPicked(null) },
				others: [],
			};
		const next = last ? start : done;
		if (!isRamp || set.idx === 0) return { main: next, others: [undoLast, skipOne, skipRest] };
		// Once a set was hard, stopping is the main button. Going again is still one tap.
		if (last && !isNewExercise && (last.rpe ?? 0) >= TOP_SET_RPE[0])
			return { main: nameTopSet, others: [undoLast, { ...start, label: "One more set", icon: undefined }] };
		return { main: next, others: [undoLast, { ...nameTopSet, icon: undefined }] };
	};
	const barHeight =
		exercise?.kind !== "main" || isFindingMax ? 40 : last ? 72 : Math.max(72, Math.min(200, screenHeight - 690));
	const onSwap = slot ? () => setIsSwapping(true) : undefined;

	return (
		<>
			<Screen
				title={day?.name ?? "Workout"}
				note={`${isFindingMax ? "Finding your max" : `Round ${session.round + 1}`}${minutes ? `, about ${minutes} min left` : ""}`}
				back={{ icon: ArrowLeft, label: "Home", onPress: onLeave }}
				top={<LiftTabs exercises={exercises} current={shown} onPick={pick} />}
				{...actions()}
			>
				{lookingBackAt ? (
					<ExerciseLog exercise={lookingBackAt} onPick={setEditing} />
				) : (
					<>
						{d.rest && last ? (
							<WorkoutResting
								rest={d.rest}
								last={last}
								next={set}
								pct={pct}
								rpe={rpe}
								isLastHidden={shown !== last.ex}
								onSwap={onSwap}
							/>
						) : (
							<WorkoutSetPanel
								session={session}
								set={set}
								setCount={exercise?.sets.length ?? 0}
								pct={pct}
								rpe={rpe}
								onSwap={onSwap}
							/>
						)}
						{exercise ? (
							<Panel>
								<HeatBars
									onPick={setEditing}
									height={barHeight}
									bars={exercise.sets.map((s) => setBar(s, last ? null : set.id, pctOf(s)))}
								/>
							</Panel>
						) : null}
					</>
				)}
			</Screen>
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
			{isSwapping && slot ? <WorkoutSwap set={set} slot={slot} onClose={() => setIsSwapping(false)} /> : null}
		</>
	);
}
