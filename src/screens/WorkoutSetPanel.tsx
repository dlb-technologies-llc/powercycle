import { Repeat2 } from "lucide-react-native";
import { findSlot, isLightRound } from "../engine/cycle";
import { isRampSet } from "../engine/maxes";
import { suggestSet } from "../engine/suggestions";
import type { Data, Session, SetLog } from "../engine/types";
import { useData } from "../store";
import { Button } from "../ui/Button";
import { WeightField } from "../ui/EditSet";
import { load, repsPlan } from "../ui/format";
import { Row, Stack } from "../ui/layout";
import { Panel, Tag } from "../ui/Panel";
import { BigNumber } from "../ui/RestTimer";
import { Text } from "../ui/Text";

/** Where the weight comes from, on the first set of a second lift or accessory. */
function weightReason(d: Data, session: Session, set: SetLog) {
	const cycle = d.cycles[session.cycleId];
	const day = cycle?.program.days[session.day];
	const slot = findSlot(cycle, session, set.slot);
	if (!cycle || !day || !slot || set.idx > 0) return null;
	const { why, last } = suggestSet(d, cycle, day.lift, slot, set.exercise, isLightRound(cycle, session.round));
	const lastTime = last && `Last time ${load(last.weight, last.reps)}${last.rpe ? `, RPE ${last.rpe}` : ""}.`;
	if (why === "guess") return "Your first time, so this weight is only a starting point.";
	if (why === "light") return lastTime ? `Light week. ${lastTime}` : "Light week.";
	return why === "up" ? `${lastTime} You hit every rep, so go up.` : lastTime;
}

type Props = {
	session: Session;
	set: SetLog;
	/** How many sets this exercise has. */
	setCount: number;
	/** Share of max, for the main lift. */
	pct?: number;
	/** The RPE to aim for, for the rest. */
	rpe?: string;
	onSwap?: () => void;
};
/** The set to do now, as big as it goes. There's nothing to choose here. */
export function WorkoutSetPanel({ session, set, setCount, pct, rpe, onSwap }: Props) {
	const d = useData();
	const isRamp = isRampSet(d, set);
	const reps = repsPlan(set);
	const reason = weightReason(d, session, set);
	return (
		<Panel
			title={isRamp ? `Set ${set.idx + 1}` : `Set ${set.idx + 1} of ${setCount}`}
			side={pct ? <Tag pct={pct}>{`${Math.round(pct * 100)}% of max`}</Tag> : rpe ? <Tag>{rpe}</Tag> : undefined}
		>
			<Stack gap="xs">
				<BigNumber
					value={set.weight ? String(set.weight) : "Bodyweight"}
					unit={set.weight ? set.unit : ""}
					label={`${set.weight ? `${set.weight} ${set.unit}` : "Bodyweight"} × ${reps}`}
				/>
				<Text variant="title" plain>{`${reps} ${reps === "1" ? "rep" : "reps"}`}</Text>
			</Stack>
			{isRamp ? (
				<>
					<Text>Work up to a hard set of 3, about RPE 8 or 9. Then stop.</Text>
					<WeightField id={set.id} />
				</>
			) : null}
			{set.amrap || reason ? (
				<Stack gap="xs">
					{set.amrap ? <Text>As many good reps as you can. Stop before one fails.</Text> : null}
					{reason ? <Text soft>{reason}</Text> : null}
				</Stack>
			) : null}
			{onSwap ? (
				<Row>
					<Button compact icon={Repeat2} label="Swap exercise" onPress={onSwap} />
				</Row>
			) : null}
		</Panel>
	);
}
