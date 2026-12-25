import { View } from "react-native";
import { editSet, setStatus } from "../engine/actions";
import { increment } from "../engine/maths";
import { act, useData } from "../store";
import { Btn, Num, Sheet } from "./kit";

/** Fix what was recorded for a set. */
export function EditSet({ id, onClose }: { id: string; onClose: () => void }) {
	const set = useData().sets[id];
	if (!set) return null;
	const status = (to: "done" | "skipped") => act((d, now) => setStatus(d, id, to, now));
	return (
		<Sheet title={`${set.exercise}, set ${set.idx + 1}`} onClose={onClose}>
			<Num
				label="weight"
				unit={set.unit}
				value={set.weight}
				step={increment(set.unit)}
				onChange={(weight) => act((d, now) => editSet(d, id, { weight }, now))}
			/>
			<Num
				label="reps"
				unit="reps"
				whole
				value={set.reps}
				step={1}
				onChange={(reps) => act((d, now) => editSet(d, id, { reps }, now))}
			/>
			<View style={{ flexDirection: "row", gap: 8 }}>
				<Btn style={{ flex: 1 }} label="Done" on={set.status === "done"} onPress={() => status("done")} />
				<Btn style={{ flex: 1 }} label="Skipped" on={set.status === "skipped"} onPress={() => status("skipped")} />
			</View>
			<Btn go size={20} style={{ minHeight: 60 }} label="Close" onPress={onClose} />
		</Sheet>
	);
}
