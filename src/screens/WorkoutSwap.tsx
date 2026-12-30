import { useState } from "react";
import { swapExercise } from "../engine/build-session";
import type { SetLog, Slot } from "../engine/types";
import { actUndoable } from "../store";
import { Button, WideButton } from "../ui/Button";
import { TextField } from "../ui/inputs";
import { Row } from "../ui/layout";
import { Sheet } from "../ui/Sheet";

/** Do another exercise for the sets that are left of this one. */
export function WorkoutSwap({ set, slot, onClose }: { set: SetLog; slot: Slot; onClose: () => void }) {
	const [typed, setTyped] = useState("");
	const swap = (name: string) => {
		actUndoable((d, now) => swapExercise(d, set.sessionId, set.ex, name, now));
		onClose();
	};
	return (
		<Sheet title="Swap for" onClose={onClose}>
			{slot.options
				.filter((option) => option.name !== set.exercise)
				.map(({ name }) => (
					<WideButton key={name} label={name} onPress={() => swap(name)} />
				))}
			<Row>
				<TextField label="Another exercise" placeholder="Something else" value={typed} onChange={setTyped} />
				<Button compact label="Use" onPress={() => typed.trim() && swap(typed.trim())} />
			</Row>
		</Sheet>
	);
}
