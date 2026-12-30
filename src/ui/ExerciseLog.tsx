import { ChevronDown, Pencil } from "lucide-react-native";
import { memo, useState } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "@/components/ui/icon";
import { type Exercise, sessionExercises } from "../engine/session";
import type { SetLog } from "../engine/types";
import { useData } from "../store";
import { Button } from "./Button";
import { EditSet } from "./EditSet";
import { load, repsPlan, restTime } from "./format";
import { List, Row } from "./layout";
import { Panel, Tag } from "./Panel";
import { Text } from "./Text";

/** The plan, but only when it says something the result doesn't. */
const offPlan = (set: SetLog) => {
	const weight = set.kind === "main" && set.weight !== set.planWeight;
	const reps = set.reps < set.planReps || (!set.amrap && set.reps > set.planRepsMax);
	return weight || reps ? `Plan was ${load(set.kind === "main" ? set.planWeight : set.weight, repsPlan(set))}` : null;
};
const SetRow = memo(({ set, onPick }: { set: SetLog; onPick: (id: string) => void }) => (
	<Pressable
		role="button"
		aria-label={`Set ${set.idx + 1}, ${set.status === "done" ? load(set.weight, set.reps) : set.status === "skipped" ? "skipped" : "to do"}. Edit`}
		disabled={set.status === "pending"}
		onPress={() => onPick(set.id)}
		className="min-h-12 flex-row items-center gap-3 py-1.5 active:opacity-60"
	>
		<Text soft className="w-5">
			{set.idx + 1}
		</Text>
		<View className="min-w-0 flex-1">
			<Text variant="strong" soft={set.status !== "done"}>
				{set.status === "done" ? load(set.weight, set.reps) : set.status === "skipped" ? "Skipped" : "To do"}
			</Text>
			{set.status === "done" && offPlan(set) ? (
				<Text variant="small" soft>
					{offPlan(set)}
				</Text>
			) : null}
		</View>
		{set.rpe === null ? null : (
			<Text variant="small" soft>
				{`RPE ${set.rpe}`}
			</Text>
		)}
		{set.restedSec === null ? null : (
			<Text variant="small" soft>
				{`${restTime(set.restedSec)} rest`}
			</Text>
		)}
		{set.status === "pending" ? null : <Icon as={Pencil} className="text-muted-foreground size-4" />}
	</Pressable>
));
/** One exercise's results. Skipped sets fold into one line, since there's nothing to read in them. */
export function ExerciseLog({ exercise, onPick }: { exercise: Exercise; onPick: (id: string) => void }) {
	const [showSkipped, setShowSkipped] = useState(false);
	const done = exercise.sets.filter((s) => s.status === "done");
	const skipped = exercise.sets.filter((s) => s.status === "skipped").length;
	const rows = showSkipped ? exercise.sets : exercise.sets.filter((s) => s.status !== "skipped");
	return (
		<Panel
			title={exercise.name}
			side={
				<Tag>
					{done.length
						? exercise.isRamp
							? `${done.length} sets`
							: `${done.length} of ${exercise.sets.length} sets`
						: "Skipped"}
				</Tag>
			}
		>
			{rows.length ? (
				<List>
					{rows.map((s) => (
						<SetRow key={s.id} set={s} onPick={onPick} />
					))}
				</List>
			) : null}
			{skipped && !showSkipped ? (
				<Row>
					<Button
						compact
						variant="quiet"
						icon={ChevronDown}
						label={`Show ${skipped} skipped`}
						onPress={() => setShowSkipped(true)}
					/>
				</Row>
			) : null}
		</Panel>
	);
}
/** Every exercise of a workout. Tap a set to fix it. */
export function SessionLog({ sessionId }: { sessionId: string }) {
	const data = useData();
	const [editing, setEditing] = useState<string | null>(null);
	return (
		<>
			{sessionExercises(data, sessionId).map((exercise) => (
				<ExerciseLog key={exercise.ex} exercise={exercise} onPick={setEditing} />
			))}
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
		</>
	);
}
