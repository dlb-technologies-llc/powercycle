import { ChevronDown, Pencil } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/icon";
import { type Exercise, exercisesOf } from "../engine/query";
import type { SetLog } from "../engine/types";
import { useData } from "../store";
import { Button } from "./Button";
import { EditSet } from "./EditSet";
import { clock, load, repsPlan } from "./format";
import { List, Row } from "./layout";
import { Panel, Tag } from "./Panel";
import { T } from "./Text";

/** The plan, but only when it says something the result doesn't. */
const offPlan = (s: SetLog) => {
	const weight = s.kind === "main" && s.weight !== s.planWeight;
	const reps = s.reps < s.planReps || (!s.amrap && s.reps > s.planRepsMax);
	return weight || reps ? `Plan was ${load(s.kind === "main" ? s.planWeight : s.weight, repsPlan(s))}` : null;
};
const SetRow = ({ s, onPick }: { s: SetLog; onPick: (id: string) => void }) => (
	<Pressable
		role="button"
		aria-label={`Set ${s.idx + 1}, ${s.status === "done" ? load(s.weight, s.reps) : s.status === "skipped" ? "skipped" : "to do"}. Edit`}
		disabled={s.status === "pending"}
		onPress={() => onPick(s.id)}
		className="min-h-12 flex-row items-center gap-3 py-1.5 active:opacity-60"
	>
		<T soft className="w-5">
			{s.idx + 1}
		</T>
		<View className="min-w-0 flex-1">
			<T as="strong" soft={s.status !== "done"}>
				{s.status === "done" ? load(s.weight, s.reps) : s.status === "skipped" ? "Skipped" : "To do"}
			</T>
			{s.status === "done" && offPlan(s) ? (
				<T as="small" soft>
					{offPlan(s)}
				</T>
			) : null}
		</View>
		{s.rpe === null ? null : (
			<T as="small" soft>
				{`RPE ${s.rpe}`}
			</T>
		)}
		{s.restedSec === null ? null : (
			<T as="small" soft>
				{`${clock(s.restedSec)} rest`}
			</T>
		)}
		{s.status === "pending" ? null : <Icon as={Pencil} className="text-muted-foreground size-4" />}
	</Pressable>
);
/** One exercise's results. Skipped sets fold into one line, since there's nothing to read in them. */
export function ExerciseLog({ exercise, onPick }: { exercise: Exercise; onPick: (id: string) => void }) {
	const [all, setAll] = useState(false);
	const done = exercise.sets.filter((s) => s.status === "done");
	const skipped = exercise.sets.filter((s) => s.status === "skipped").length;
	const rows = all ? exercise.sets : exercise.sets.filter((s) => s.status !== "skipped");
	return (
		<Panel
			title={exercise.name}
			side={
				<Tag>
					{done.length
						? exercise.open
							? `${done.length} sets`
							: `${done.length} of ${exercise.sets.length} sets`
						: "Skipped"}
				</Tag>
			}
		>
			{rows.length ? (
				<List>
					{rows.map((s) => (
						<SetRow key={s.id} s={s} onPick={onPick} />
					))}
				</List>
			) : null}
			{skipped && !all ? (
				<Row>
					<Button hug kind="quiet" icon={ChevronDown} label={`Show ${skipped} skipped`} onPress={() => setAll(true)} />
				</Row>
			) : null}
		</Panel>
	);
}
/** Every exercise of a workout. Tap a set to fix it. */
export function SessionLog({ sessionId }: { sessionId: string }) {
	const d = useData();
	const [editing, setEditing] = useState<string | null>(null);
	return (
		<>
			{exercisesOf(d, sessionId).map((e) => (
				<ExerciseLog key={e.ex} exercise={e} onPick={setEditing} />
			))}
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
		</>
	);
}
