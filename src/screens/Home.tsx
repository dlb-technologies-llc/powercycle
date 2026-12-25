import { useState } from "react";
import * as a from "../engine/actions";
import { nextWorkout, roundGoal, setsOf, workoutState } from "../engine/query";
import type { Cycle } from "../engine/types";
import { askToNotify } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { type Action, Fill, Row, Screen, Section, T, ToneProvider } from "../ui/core";
import { lifts, liftTone, neutral } from "../ui/theme";
import { CyclePlates, LiftHero, LoadProfile, midSentence } from "../ui/training";

type Go = (to: "workout" | "history" | "settings" | "setup") => void;

export function Home({ cycle, open, go }: { cycle: Cycle; open: boolean; go: Go }) {
	const d = useData();
	const next = nextWorkout(d, cycle);
	const [picked, setPicked] = useState<{ round: number; day: number } | null>(null);
	const live = open ? Object.values(d.sessions).find((s) => s.endedAt === null) : undefined;
	const at = live ?? picked ?? next;
	const day = at && cycle.program.days[at.day];
	const round = at && cycle.program.rounds[at.round];

	const sets = live ? setsOf(d, live.id) : at ? a.planSession(d, cycle, at.round, at.day, 0).sets : [];
	const main = sets.filter((s) => s.kind === "main");
	const second = sets.filter((s) => s.kind === "secondary");
	const top = Math.max(0, ...main.map((s) => s.planWeight));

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
	const others: Action[] = [
		{ label: "History", onPress: () => go("history") },
		{ label: "Settings", onPress: () => go("settings") },
	];
	if (at && !live && isNext)
		others.push({
			label: "Skip",
			hint: "Skip this workout",
			onPress: () => act((x, now) => a.passWorkout(x, at.round, at.day, now)),
		});
	if (at && !live && !isNext && next)
		others.push({ label: "Go to next", hint: "Back to what's next", onPress: () => setPicked(null) });

	return (
		<ToneProvider tone={day ? liftTone(day.lift) : neutral}>
			<Screen
				title={day ? undefined : "Cycle done"}
				main={
					at
						? { label: live ? "Continue" : "Start", onPress: start }
						: { label: "Set new maxes", onPress: () => go("setup") }
				}
				others={others}
			>
				{at && day && round ? (
					<>
						<LiftHero
							name={day.name}
							detail={`Round ${at.round + 1} of ${cycle.program.rounds.length}: ${roundGoal(round.sets).long}`}
							weight={top}
							unit={cycle.unit}
							color={lifts[day.lift].bright}
						/>
						<LoadProfile
							sets={main.map((s) => ({
								id: String(s.idx),
								pct: round.sets[s.idx]?.pct ?? 0,
								weight: s.planWeight,
								reps: s.planReps,
								amrap: s.amrap,
								status: s.status,
							}))}
						/>
						{second[0] ? (
							<Row>
								<Fill>
									<T as="strong">{`Then ${midSentence(second[0].exercise)}`}</T>
								</Fill>
								<T>{`${second.length} × ${second[0].planReps} to ${second[0].planRepsMax} at ${second[0].weight} ${second[0].unit}`}</T>
							</Row>
						) : null}
					</>
				) : (
					<T>All four rounds are behind you. Check your new maxes and go again.</T>
				)}
				<Section title="Your cycle" note="Weights climb for three rounds, then a light one to recover.">
					<CyclePlates
						cycle={cycle}
						state={(r, x) => workoutState(d, cycle, r, x)}
						at={at}
						disabled={!!live}
						onPick={setPicked}
					/>
				</Section>
			</Screen>
		</ToneProvider>
	);
}
