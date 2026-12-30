import { editSet, setStatus } from "../engine/actions";
import { increment } from "../engine/maths";
import { isLight, isRamp, slotOf, TOP_RPE, targetRpe } from "../engine/query";
import { act, useData } from "../store";
import { Button, WideButton } from "./Button";
import { ScalePicker } from "./choices";
import { NumberField, NumberPair } from "./inputs";
import { Row } from "./layout";
import { Sheet } from "./Sheet";

/** Choose the weight for a set you haven't done yet. Only for ramps, where the jumps are up to you. */
export function WeightField({ id }: { id: string }) {
	const set = useData().sets[id];
	if (!set) return null;
	return (
		<NumberField
			title="Pick your own weight"
			label="weight"
			value={set.weight}
			step={increment(set.unit)}
			onChange={(weight) => act((d, now) => editSet(d, id, { weight }, now))}
		/>
	);
}

/** The two numbers that say what you did. */
export function ResultFields({ id }: { id: string }) {
	const set = useData().sets[id];
	if (!set) return null;
	return (
		<NumberPair>
			<NumberField
				title={`Weight, ${set.unit}`}
				label="weight"
				value={set.weight}
				step={increment(set.unit)}
				onChange={(weight) => act((d, now) => editSet(d, id, { weight }, now))}
			/>
			<NumberField
				title="Reps"
				label="reps"
				whole
				value={set.reps}
				step={1}
				onChange={(reps) => act((d, now) => editSet(d, id, { reps }, now))}
			/>
		</NumberPair>
	);
}

const SCALE = [5, 6, 7, 8, 9, 10];
/** How hard it felt. Optional, and tapping again clears it. */
export function RpeField({ id }: { id: string }) {
	const d = useData();
	const set = d.sets[id];
	const session = set && d.sessions[set.sessionId];
	const cycle = session && d.cycles[session.cycleId];
	const slot = set && slotOf(cycle, session, set.slot);
	const ramp = !!set && isRamp(d, set);
	if (!set || (set.kind === "main" && !ramp)) return null;
	const [low, high] = ramp ? TOP_RPE : slot && session ? targetRpe(slot, isLight(cycle, session.round)) : [0, 0];
	return (
		<ScalePicker
			title="RPE"
			note={high ? `Target ${low}–${high}` : undefined}
			values={SCALE}
			target={[low, high]}
			value={set.rpe}
			onChange={(rpe) => act((x, now) => editSet(x, id, { rpe }, now))}
		/>
	);
}

/** Fix what was recorded for a set. */
export function EditSet({ id, onClose }: { id: string; onClose: () => void }) {
	const set = useData().sets[id];
	if (!set) return null;
	const status = (to: "done" | "skipped") => act((d, now) => setStatus(d, id, to, now));
	return (
		<Sheet title={`${set.exercise}, set ${set.idx + 1}`} onClose={onClose}>
			<ResultFields id={id} />
			<RpeField id={id} />
			<Row>
				<Button label="Done" variant={set.status === "done" ? "selected" : "control"} onPress={() => status("done")} />
				<Button
					label="Skipped"
					variant={set.status === "skipped" ? "selected" : "control"}
					onPress={() => status("skipped")}
				/>
			</Row>
			<WideButton variant="action" label="Close" onPress={onClose} />
		</Sheet>
	);
}
