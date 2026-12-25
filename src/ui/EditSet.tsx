import { editSet, setStatus } from "../engine/actions";
import { increment } from "../engine/maths";
import { setsOf } from "../engine/query";
import { act, useData } from "../store";
import { Button, NumberField, NumberPair, Row, Sheet, Stack, T, WideButton } from "./core";

/** The two numbers that say what you did. */
export function DidFields({ id }: { id: string }) {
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

const LEFT = [0, 1, 2, 3, 4];
/** Optional: how hard it was. One tap, and the next weight adjusts to match. */
export function EffortField({ id }: { id: string }) {
	const d = useData();
	const set = d.sets[id];
	if (!set || set.kind === "main") return null;
	const next = setsOf(d, set.sessionId).find((s) => s.ex === set.ex && s.status === "pending");
	const pick = (n: number) => act((x, now) => editSet(x, id, { repsLeft: set.repsLeft === n ? null : n }, now));
	return (
		<Stack>
			<T as="small" soft>
				How many more reps could you have done?
			</T>
			<Row>
				{LEFT.map((n) => (
					<Button
						key={n}
						label={n === 4 ? "4+" : String(n)}
						hint={`${n === 4 ? "4 or more" : n} left`}
						kind={set.repsLeft === n ? "selected" : "control"}
						onPress={() => pick(n)}
					/>
				))}
			</Row>
			<T as="small" soft>
				{set.repsLeft === null
					? "Optional. It sets your next weight for you."
					: next && next.weight !== set.weight
						? `Next set changed to ${next.weight} ${next.unit}.`
						: next
							? "On target. Same weight next set."
							: "Saved. Next time's weight adjusts to match."}
			</T>
		</Stack>
	);
}

/** Fix what was recorded for a set. */
export function EditSet({ id, onClose }: { id: string; onClose: () => void }) {
	const set = useData().sets[id];
	if (!set) return null;
	const status = (to: "done" | "skipped") => act((d, now) => setStatus(d, id, to, now));
	return (
		<Sheet title={`${set.exercise}, set ${set.idx + 1}`} onClose={onClose}>
			<DidFields id={id} />
			<EffortField id={id} />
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
