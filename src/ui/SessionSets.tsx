import { useState } from "react";
import { Pressable, View } from "react-native";
import { exercisesOf } from "../engine/query";
import { useData } from "../store";
import { EditSet } from "./EditSet";
import { C, Tx } from "./kit";

/** Every recorded set of a workout. Tap one to fix it. */
export function SessionSets({ sessionId }: { sessionId: string }) {
	const d = useData();
	const [shown, setShown] = useState<number | null>(null);
	const [editing, setEditing] = useState<string | null>(null);
	return (
		<View style={{ gap: 14 }}>
			{exercisesOf(d, sessionId).map((e) => (
				<View key={e.ex} style={{ gap: 6 }}>
					<Tx bold>{e.name}</Tx>
					<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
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
									<Pressable
										key={s.id}
										role="button"
										aria-label={`Set ${s.idx + 1}: ${text}`}
										onPress={() => setEditing(s.id)}
										style={{
											minHeight: 44,
											justifyContent: "center",
											paddingHorizontal: 10,
											borderRadius: 10,
											backgroundColor: s.status === "done" ? C.key : "transparent",
											borderWidth: s.status === "done" ? 0 : 1.5,
											borderStyle: "dashed",
											borderColor: "#8b877b",
										}}
									>
										<Tx soft={s.status !== "done"} size={15}>
											{text}
										</Tx>
									</Pressable>
								);
							})}
						{shown !== e.ex && e.sets.some((s) => s.status === "skipped") ? (
							<Pressable
								role="button"
								onPress={() => setShown(e.ex)}
								style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 10 }}
							>
								<Tx soft size={15}>{`${e.sets.filter((s) => s.status === "skipped").length} skipped`}</Tx>
							</Pressable>
						) : null}
					</View>
				</View>
			))}
			{editing ? <EditSet id={editing} onClose={() => setEditing(null)} /> : null}
		</View>
	);
}
