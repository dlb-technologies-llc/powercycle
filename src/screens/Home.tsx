import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as a from "../engine/actions";
import { exercisesOf, nextWorkout, workoutState } from "../engine/query";
import type { Cycle } from "../engine/types";
import { askToNotify } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { Bar, Big, Btn, C, Tx } from "../ui/kit";

const SHORT = { squat: "Squat", bench: "Bench", deadlift: "Deadlift", press: "Press" };

export function Home({
	cycle,
	open,
	go,
}: {
	cycle: Cycle;
	open: boolean;
	go: (to: "workout" | "history" | "settings" | "setup") => void;
}) {
	const d = useData();
	const inset = useSafeAreaInsets();
	const next = nextWorkout(d, cycle);
	const [picked, setPicked] = useState<{ round: number; day: number } | null>(null);
	const live = open ? Object.values(d.sessions).find((s) => s.endedAt === null) : undefined;
	const at = live ?? picked ?? next;
	const day = at && cycle.program.days[at.day];
	const round = at && cycle.program.rounds[at.round];

	const plan = at && !live ? a.planSession(d, cycle, at.round, at.day, 0).sets : [];
	const sets = live ? exercisesOf(d, live.id).flatMap((e) => e.sets) : plan;
	const top = sets
		.filter((s) => s.kind === "main")
		.reduce<(typeof sets)[number] | null>((m, s) => (!m || s.planWeight >= m.planWeight ? s : m), null);
	const second = sets.find((s) => s.kind === "secondary");
	const start = () => {
		if (!at) return;
		if (!live) {
			clearUndo();
			askToNotify().catch(() => {});
			act((x, now) => a.startSession(x, at.round, at.day, now));
			setPicked(null);
		}
		go("workout");
	};
	const isNext = next && at && next.round === at.round && next.day === at.day;

	return (
		<View style={{ flex: 1, backgroundColor: C.paper, paddingTop: inset.top }}>
			<ScrollView contentContainerStyle={{ gap: 22, paddingVertical: 20 }}>
				{at && day && round && top ? (
					<View style={{ gap: 12 }}>
						<View style={{ paddingHorizontal: 16 }}>
							<Big size={day.name.length > 10 ? 40 : 54}>{day.name}</Big>
							<Tx
								bold
								size={20}
							>{`Up to ${top.planWeight} ${top.unit} for ${top.planReps}${top.amrap ? " or more" : ""}`}</Tx>
						</View>
						<Bar weight={top.planWeight} settings={{ ...d.settings, unit: cycle.unit }} />
						<Tx style={{ paddingHorizontal: 16 }}>
							{second ? `Then ${second.exercise.toLowerCase()}, ${second.weight} ${second.unit}` : ""}
						</Tx>
					</View>
				) : (
					<View style={{ paddingHorizontal: 16, gap: 6 }}>
						<Big size={48}>Cycle done</Big>
						<Tx>All four rounds are behind you. Check your new maxes and go again.</Tx>
					</View>
				)}
				<View style={{ paddingHorizontal: 16, gap: 8 }}>
					{at ? (
						<Btn go label={live ? "Continue" : "Start"} onPress={start} />
					) : (
						<Btn go label="Set new maxes" onPress={() => go("setup")} />
					)}
					{at && !live && isNext ? (
						<Btn
							plain
							label="Skip this workout"
							onPress={() => act((x, now) => a.passWorkout(x, at.round, at.day, now))}
						/>
					) : null}
					{at && !live && !isNext && next ? (
						<Btn plain label="Back to what's next" onPress={() => setPicked(null)} />
					) : null}
				</View>

				<View style={{ paddingHorizontal: 16, gap: 6 }}>
					{cycle.program.rounds.map((r, ri) => (
						<View key={r.name} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
							<Tx size={14} style={{ width: 58 }}>
								{r.name}
							</Tx>
							{cycle.program.days.map((x, di) => {
								const state = workoutState(d, cycle, ri, di);
								const here = at?.round === ri && at.day === di;
								return (
									<Pressable
										key={x.lift}
										role="button"
										aria-label={`${r.name}, ${x.name}, ${state === "done" ? "done" : state === "passed" ? "skipped" : "to do"}`}
										disabled={!!live}
										onPress={() => setPicked({ round: ri, day: di })}
										style={{
											flex: 1,
											minWidth: 0,
											height: 46,
											borderRadius: 8,
											alignItems: "center",
											justifyContent: "center",
											backgroundColor: state === "done" ? C.ink : state === "passed" ? C.paper : C.key,
											borderWidth: here ? 3 : state === "passed" ? 1.5 : 0,
											borderColor: here ? C.blue : "#8b877b",
											borderStyle: state === "passed" && !here ? "dashed" : "solid",
										}}
									>
										<Tx
											size={13}
											bold={here}
											lines={1}
											style={{ color: state === "done" ? C.paper : state === "passed" ? C.soft : C.ink }}
										>
											{SHORT[x.lift]}
										</Tx>
									</Pressable>
								);
							})}
						</View>
					))}
				</View>
				<View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16 }}>
					<Btn label="History" onPress={() => go("history")} style={{ flex: 1 }} />
					<Btn label="Settings" onPress={() => go("settings")} style={{ flex: 1 }} />
				</View>
			</ScrollView>
		</View>
	);
}
