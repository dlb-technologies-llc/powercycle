import { useState } from "react";
import { exercisesOf } from "../engine/query";
import { useData } from "../store";
import { Stack, T } from "./core";
import { EditSet } from "./EditSet";
import { ChipRow, SetChip } from "./training";

/** Every recorded set of a workout. Tap one to fix it. */
export function SessionSets({ sessionId }: { sessionId: string }) {
	const d = useData();
	const [shown, setShown] = useState<number | null>(null);
	const [editing, setEditing] = useState<string | null>(null);
	return (
		<Stack gap="m">
			{exercisesOf(d, sessionId).map((e) => {
				const skipped = e.sets.filter((s) => s.status === "skipped").length;
				return (
					<Stack key={e.ex}>
						<T as="strong">{e.name}</T>
						<ChipRow>
							{e.sets
								.filter((s) => s.status !== "skipped" || shown === e.ex)
								.map((s) => {
									const text =
										s.status === "done"
											? `${s.weight || "BW"} × ${s.reps}`
											: s.status === "skipped"
												? "Skipped"
												: "To do";
									return (
										<SetChip
											key={s.id}
											text={text}
											label={`Set ${s.idx + 1}: ${text}`}
											done={s.status === "done"}
											onPress={() => setEditing(s.id)}
										/>
									);
								})}
							{skipped && shown !== e.ex ? (
								<SetChip
									text={`${skipped} skipped`}
									label={`Show ${skipped} skipped`}
									done={false}
									onPress={() => setShown(e.ex)}
								/>
							) : null}
						</ChipRow>
					</Stack>
				);
			})}
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
		</Stack>
	);
}
