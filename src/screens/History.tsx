import { ArrowLeft, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { CARDIO_NAME, hideCardio, shownCardio } from "../engine/cardio";
import { isFindingMaxes } from "../engine/cycle";
import { maxFromSet, topSet } from "../engine/maxes";
import { sessionSets } from "../engine/records";
import { deleteSession } from "../engine/session";
import type { Cardio, Data, Session, Walk } from "../engine/types";
import { deleteWalk } from "../engine/walk";
import { distanceUnit, formatDistance, formatDuration, metersPer, walkMs } from "../engine/walk-stats";
import { act, clearUndo, useData } from "../store";
import { ConfirmButton, WideButton } from "../ui/Button";
import { SessionLog } from "../ui/ExerciseLog";
import { HeatStrip } from "../ui/HeatBars";
import { Fill, Row } from "../ui/layout";
import { Expander, Stats } from "../ui/Panel";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { WalkLog } from "../ui/WalkLog";

const describe = (d: Data, s: Session) => {
	const program = d.cycles[s.cycleId]?.program;
	const done = sessionSets(d, s.id).filter((x) => x.status === "done");
	const best = done
		.filter((x) => x.kind === "main")
		.reduce<(typeof done)[number] | null>((m, x) => (!m || x.weight >= m.weight ? x : m), null);
	const main = sessionSets(d, s.id).filter((x) => x.kind === "main");
	const cycle = d.cycles[s.cycleId];
	const lift = program?.days[s.day]?.lift;
	const top = isFindingMaxes(cycle, s.round) && cycle && lift ? topSet(d, cycle, lift) : null;
	const max = top && maxFromSet(top);
	const plan = program?.rounds[s.round]?.sets;
	return {
		pcts: main.map((x) =>
			x.status !== "done" ? null : max ? Math.min(1, x.weight / max) : (plan?.[x.idx]?.pct ?? null),
		),
		title: program?.days[s.day]?.name ?? "Workout",
		detail: `${isFindingMaxes(cycle, s.round) ? "Finding your max" : `Round ${s.round + 1}`}, ${best ? `best ${best.weight} ${best.unit} × ${best.reps}, ` : ""}${done.length} ${done.length === 1 ? "set" : "sets"}`,
		date: day(s.endedAt ?? s.startedAt),
	};
};
const day = (at: number) =>
	new Date(at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

function WalkEntry({ walk, open, onPress }: { walk: Walk; open: boolean; onPress: () => void }) {
	return (
		<Expander
			open={open}
			onPress={onPress}
			header={
				<Fill>
					<Row>
						<Text variant="strong">Walk</Text>
						<Text variant="small" soft>
							{day(walk.startedAt)}
						</Text>
					</Row>
					<Text variant="small" soft lines={1}>
						{`${formatDistance(walk)} ${walk.unit} in ${formatDuration(walkMs(walk, 0))}`}
					</Text>
				</Fill>
			}
		>
			<WalkLog walk={walk} />
			<ConfirmButton
				icon={Trash2}
				label="Delete walk"
				confirmLabel="Tap again to delete it for good"
				onPress={() => act((x) => deleteWalk(x, walk.id))}
			/>
		</Expander>
	);
}

function CardioEntry({ entry: x, open, onPress }: { entry: Cardio; open: boolean; onPress: () => void }) {
	const unit = distanceUnit(useData().settings.unit);
	const far = x.meters === null ? null : (x.meters / metersPer(unit)).toFixed(2);
	const time = formatDuration(x.endedAt - x.startedAt);
	return (
		<Expander
			open={open}
			onPress={onPress}
			header={
				<Fill>
					<Row>
						<Text variant="strong">{CARDIO_NAME[x.kind]}</Text>
						<Text variant="small" soft>
							{day(x.startedAt)}
						</Text>
					</Row>
					<Text variant="small" soft lines={1}>
						{`Peloton, ${far ? `${far} ${unit} in ` : ""}${time}`}
					</Text>
				</Fill>
			}
		>
			{x.title ? <Text>{x.title}</Text> : null}
			<Stats
				unboxed
				items={[
					{ label: "Time", value: time },
					...(far ? [{ label: unit === "mi" ? "Miles" : "Km", value: far }] : []),
					...(x.calories ? [{ label: "Calories", value: String(x.calories) }] : []),
					...(x.heartRate ? [{ label: "Avg bpm", value: String(x.heartRate) }] : []),
				]}
			/>
			<ConfirmButton
				icon={Trash2}
				label="Remove from history"
				confirmLabel="Tap again to remove it"
				onPress={() => act((d, now) => hideCardio(d, x.id, now))}
			/>
		</Expander>
	);
}

export function History({ onBack }: { onBack: () => void }) {
	const d = useData();
	const [open, setOpen] = useState<string | null>(null);
	const [limit, setLimit] = useState(30);
	const past = [
		...Object.values(d.sessions).filter((s) => s.endedAt !== null && !s.passed),
		...Object.values(d.walks).filter((w) => w.endedAt !== null),
		...shownCardio(d),
	].sort((x, y) => y.startedAt - x.startedAt);
	return (
		<Screen title="History" back={{ icon: ArrowLeft, label: "Back", onPress: onBack }}>
			{past.length ? null : <Text>Finished workouts and walks show up here. Tap any set to fix it.</Text>}
			{past.slice(0, limit).map((s) => {
				if ("kind" in s)
					return (
						<CardioEntry
							key={s.id}
							entry={s}
							open={open === s.id}
							onPress={() => setOpen(open === s.id ? null : s.id)}
						/>
					);
				if ("route" in s)
					return (
						<WalkEntry key={s.id} walk={s} open={open === s.id} onPress={() => setOpen(open === s.id ? null : s.id)} />
					);
				const { title, detail, date, pcts } = describe(d, s);
				const isOpen = open === s.id;
				return (
					<Expander
						key={s.id}
						open={isOpen}
						onPress={() => setOpen(isOpen ? null : s.id)}
						header={
							<Row gap="m">
								<HeatStrip pcts={pcts} />
								<Fill>
									<Row>
										<Text variant="strong">{title}</Text>
										<Text variant="small" soft>
											{date}
										</Text>
									</Row>
									<Text variant="small" soft lines={1}>
										{detail}
									</Text>
								</Fill>
							</Row>
						}
					>
						<SessionLog sessionId={s.id} />
						<ConfirmButton
							icon={Trash2}
							label="Delete workout"
							confirmLabel="Tap again to delete it for good"
							onPress={() => {
								act((x) => deleteSession(x, s.id));
								clearUndo();
							}}
						/>
					</Expander>
				);
			})}
			{past.length > limit ? <WideButton label="Show older workouts" onPress={() => setLimit(limit + 30)} /> : null}
		</Screen>
	);
}
