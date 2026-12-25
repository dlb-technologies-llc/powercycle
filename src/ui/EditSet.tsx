import { editSet, setStatus } from "../engine/actions";
import { increment } from "../engine/maths";
import { act, useData } from "../store";
import { Button, NumberRow, Row, Sheet, WideButton } from "./core";

/** Fix what was recorded for a set. */
export function EditSet({ id, onClose }: { id: string; onClose: () => void }) {
	const set = useData().sets[id];
	if (!set) return null;
	const status = (to: "done" | "skipped") => act((d, now) => setStatus(d, id, to, now));
	return (
		<Sheet title={`${set.exercise}, set ${set.idx + 1}`} onClose={onClose}>
			<NumberRow
				title="Weight"
				label="weight"
				unit={set.unit}
				value={set.weight}
				step={increment(set.unit)}
				onChange={(weight) => act((d, now) => editSet(d, id, { weight }, now))}
			/>
			<NumberRow
				title="Reps"
				label="reps"
				whole
				value={set.reps}
				step={1}
				onChange={(reps) => act((d, now) => editSet(d, id, { reps }, now))}
			/>
			<Row>
				<Button label="Done" kind={set.status === "done" ? "selected" : "control"} onPress={() => status("done")} />
				<Button
					label="Skipped"
					kind={set.status === "skipped" ? "selected" : "control"}
					onPress={() => status("skipped")}
				/>
			</Row>
			<WideButton kind="action" label="Close" onPress={onClose} />
		</Sheet>
	);
}
