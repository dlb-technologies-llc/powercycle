import { Repeat2 } from "lucide-react-native";
import { isRampSet, maxFromSet } from "../engine/maxes";
import type { Data, Rest, SetLog } from "../engine/types";
import { estimateMax, roundTo, weightStep } from "../engine/weights";
import { useData } from "../store";
import { Button } from "../ui/Button";
import { ResultFields, RpeField } from "../ui/EditSet";
import { load, midSentence, repsPlan } from "../ui/format";
import { Row, Stack } from "../ui/layout";
import { Panel, Tag } from "../ui/Panel";
import { RestTimer } from "../ui/RestTimer";
import { Text } from "../ui/Text";

type Props = {
	rest: Rest;
	/** The set you just did, which this rest is for. */
	last: SetLog;
	/** The set to do next. */
	next: SetLog;
	/** Share of max, for the main lift. */
	pct?: number;
	/** The RPE to aim for, for the rest. */
	rpe?: string;
	/** Leaves the last set out, once you've moved on to look at another exercise. */
	isLastHidden: boolean;
	onSwap?: () => void;
};
/** What an all-out set says about your max. */
function maxNote(d: Data, set: SetLog) {
	if (isRampSet(d, set)) {
		if (set.reps < 1 || set.reps > 10) return undefined;
		return set.rpe === null || set.rpe < 7
			? "Pick an RPE. It's used to work out your max."
			: `Estimated max ${maxFromSet(set)} ${set.unit}`;
	}
	if (!set.amrap || set.reps < 1) return undefined;
	if (set.reps > 10) return "Too many reps to estimate a max from.";
	return `Estimated max ${roundTo(estimateMax(set.weight, set.reps), weightStep(set.unit))} ${set.unit}`;
}

/** How long you've rested and what it's for, with the set you just did open for correcting. */
export function WorkoutResting({ rest, last, next, pct, rpe, isLastHidden, onSwap }: Props) {
	const d = useData();
	const isNewExercise = last.ex !== next.ex;
	return (
		<>
			<Panel>
				<RestTimer rest={rest} />
				<Row>
					<Stack gap="xs">
						<Text variant="small" soft>
							{`Up next: ${isNewExercise ? midSentence(next.exercise) : `set ${next.idx + 1}`}${rpe ? `, ${rpe}` : ""}`}
						</Text>
						<Text variant="number">{load(next.weight, repsPlan(next))}</Text>
					</Stack>
					{onSwap ? (
						<Button compact icon={Repeat2} label="Swap" spokenLabel="Swap exercise" onPress={onSwap} />
					) : pct ? (
						<Tag pct={pct}>{`${Math.round(pct * 100)}% of max`}</Tag>
					) : null}
				</Row>
			</Panel>
			{isLastHidden ? null : (
				<Panel
					title={`You did ${isNewExercise ? `${midSentence(last.exercise)}, ` : ""}set ${last.idx + 1}`}
					note={maxNote(d, last)}
				>
					<ResultFields id={last.id} />
					<RpeField id={last.id} />
				</Panel>
			)}
		</>
	);
}
