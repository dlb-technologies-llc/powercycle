import { Check, Plus, Undo2 } from "lucide-react-native";
import { addExtra } from "../engine/build-session";
import { isFindingMaxes, isLightRound } from "../engine/cycle";
import { maxFromSet, topSet } from "../engine/maxes";
import { trainingMs } from "../engine/rest";
import { sessionExercises } from "../engine/session";
import { finishSession } from "../engine/start-finish";
import { preferredExercise } from "../engine/suggestions";
import type { Session, SetLog } from "../engine/types";
import { estimateMax, roundTo, weightStep } from "../engine/weights";
import { act, actUndoable, clearUndo, undo, useCanUndo, useData } from "../store";
import { WideButton } from "../ui/Button";
import { ResultFields, RpeField } from "../ui/EditSet";
import { SessionLog } from "../ui/ExerciseLog";
import { midSentence } from "../ui/format";
import { Panel, Stats } from "../ui/Panel";
import { Screen } from "../ui/Screen";

/** How it went, with the last set still open for correcting. */
export function WorkoutSummary({ session, onLeave }: { session: Session; onLeave: () => void }) {
	const d = useData();
	const canUndo = useCanUndo();
	const exercises = sessionExercises(d, session.id);
	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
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
	const isFindingMax = isFindingMaxes(cycle, session.round);
	const tested = isFindingMax && cycle && day ? topSet(d, cycle, day.lift) : null;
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
			note={note ?? (isFindingMax ? `${day?.name}, finding your max` : `${day?.name}, round ${session.round + 1}`)}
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
				<Panel title="Add an accessory" note={`${isLightRound(cycle, session.round) ? "Two" : "Three"} sets each.`}>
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
