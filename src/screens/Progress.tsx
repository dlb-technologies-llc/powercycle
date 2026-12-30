import { ArrowLeft } from "lucide-react-native";
import { useMemo, useState } from "react";
import type { MaxEstimate } from "../engine/estimated-max";
import { averageWeekMs, bestSets, maxHistory, trainingWeeks } from "../engine/progress";
import { LIFTS, type Lift, type Unit } from "../engine/types";
import { useData } from "../store";
import { hoursAndMinutes, LIFT_NAME, load, shortDate } from "../ui/format";
import { Fill, Row, Stack } from "../ui/layout";
import { MaxChart, MaxSparkline } from "../ui/MaxChart";
import { Expander, Panel } from "../ui/Panel";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";
import { WeekChart } from "../ui/WeekChart";

const WEEKS_SHOWN = 8;

/** Whether the time you put in is working: each lift's estimated max, then the time itself. */
export function Progress({ onBack }: { onBack: () => void }) {
	const d = useData();
	const [open, setOpen] = useState<Lift | null>(null);
	const history = useMemo(() => maxHistory(d), [d]);
	const weeks = useMemo(() => trainingWeeks(d, Date.now(), WEEKS_SHOWN), [d]);
	const average = averageWeekMs(weeks);
	const dates = LIFTS.flatMap((lift) => history[lift].map((point) => point.at));
	const missing = LIFTS.filter((lift) => !history[lift].length).map((lift) => LIFT_NAME[lift]);
	return (
		<Screen title="Progress" back={{ icon: ArrowLeft, label: "Back", onPress: onBack }}>
			{dates.length ? (
				LIFTS.filter((lift) => history[lift].length).map((lift) => (
					<LiftProgress
						key={lift}
						lift={lift}
						points={history[lift]}
						from={Math.min(...dates)}
						to={Math.max(...dates)}
						open={open === lift}
						onPress={() => setOpen(open === lift ? null : lift)}
					/>
				))
			) : (
				<Panel
					title="No estimated maxes yet"
					note="Your first all-out set of a main lift starts a line here, and each one after adds to it."
				/>
			)}
			{dates.length ? (
				<Text variant="small" soft>
					{`Estimated from your all-out sets, and your top sets when finding your maxes.${missing.length ? ` None yet for ${missing.join(", ")}.` : ""}`}
				</Text>
			) : null}
			{weeks.length ? (
				<Panel
					title="Time spent"
					note={average === null ? "Your first week." : `${hoursAndMinutes(average)} in an average week.`}
				>
					<WeekChart weeks={weeks} slots={WEEKS_SHOWN} />
				</Panel>
			) : (
				<Panel title="No time recorded yet" note="Workouts, walks and rides add up here week by week." />
			)}
		</Screen>
	);
}

function LiftProgress({
	lift,
	points,
	from,
	to,
	open,
	onPress,
}: {
	lift: Lift;
	points: MaxEstimate[];
	from: number;
	to: number;
	open: boolean;
	onPress: () => void;
}) {
	const d = useData();
	const unit = d.settings.unit;
	const best = useMemo(() => (open ? bestSets(d, lift) : []), [d, lift, open]);
	return (
		<Expander
			open={open}
			onPress={onPress}
			header={
				<Row gap="m">
					<MaxSparkline points={points} from={from} to={to} />
					<Fill>
						<Row>
							<Text variant="strong">{LIFT_NAME[lift]}</Text>
							<Text variant="heading" plain>{`${points.at(-1)?.max} ${unit}`}</Text>
						</Row>
						<Text variant="small" soft lines={1}>
							{changeSince(points, unit)}
						</Text>
					</Fill>
				</Row>
			}
		>
			<MaxChart name={LIFT_NAME[lift]} points={points} unit={unit} />
			<Stack>
				<Text variant="heading">Best sets</Text>
				<Stack>
					{best.map((set) => (
						<Row key={set.id}>
							<Text variant="strong">{load(`${set.weight} ${set.unit}`, set.reps)}</Text>
							<Text variant="small" soft>
								{shortDate(set.doneAt ?? 0)}
							</Text>
						</Row>
					))}
				</Stack>
			</Stack>
		</Expander>
	);
}

function changeSince(points: MaxEstimate[], unit: Unit) {
	const first = points[0];
	const last = points.at(-1);
	if (!first || !last) return "";
	if (first === last) return `First estimate, ${shortDate(first.at)}`;
	const change = last.max - first.max;
	if (!change) return `Same as ${shortDate(first.at)}`;
	return `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} ${unit} since ${shortDate(first.at)}`;
}
