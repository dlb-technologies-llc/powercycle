import { Pressable, View } from "react-native";
import { Text as BaseText } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { roundGoal, type WorkoutStatus } from "../engine/cycle";
import type { Cycle } from "../engine/types";
import { Text } from "./Text";
import { heat, onHeat } from "./theme";

type Spot = { round: number; day: number };
const SHORT_NAME = { squat: "Squat", bench: "Bench", deadlift: "Deadlift", press: "Press" };
/** The whole cycle, already worked out: the top weight of every workout. */
export const CycleTable = ({
	cycle,
	topSet,
	stateOf,
	current,
	disabled,
	onPick,
}: {
	cycle: Cycle;
	topSet: (round: number, day: number) => { weight: number; pct: number };
	stateOf: (round: number, day: number) => WorkoutStatus;
	/** The workout that's up next. */
	current: Spot | null;
	disabled: boolean;
	onPick: (spot: Spot) => void;
}) => (
	<View className="gap-1.5">
		<View className="flex-row gap-1.5">
			<View className="w-[58px]" />
			{cycle.program.days.map((day) => (
				<View key={day.lift} className="min-w-0 flex-1">
					<Text variant="small" center soft lines={1}>
						{SHORT_NAME[day.lift]}
					</Text>
				</View>
			))}
		</View>
		{cycle.program.rounds.map(({ name: roundName, sets }, round) => (
			<View key={roundName} className="flex-row items-center gap-1.5">
				<View className="w-[58px]">
					<Text variant="small">{`Round ${round + 1}`}</Text>
					<Text variant="small" soft>
						{roundGoal(sets).short}
					</Text>
				</View>
				{cycle.program.days.map(({ lift, name }, day) => {
					const state = stateOf(round, day);
					const { weight, pct } = topSet(round, day);
					const isCurrent = current?.round === round && current.day === day;
					return (
						<Pressable
							key={lift}
							role="button"
							aria-label={`Round ${round + 1}, ${name}, ${state === "done" ? "done" : state === "skipped" ? "skipped" : "to do"}`}
							disabled={disabled}
							hitSlop={2}
							onPress={() => onPick({ round, day })}
							className={cn(
								"bg-muted h-11 min-w-0 flex-1 items-center justify-center rounded-md border-2 border-transparent active:opacity-60",
								isCurrent && "border-primary",
							)}
							style={state === "done" ? { backgroundColor: heat(pct) } : undefined}
						>
							<BaseText
								className={cn("text-[15px] font-semibold tabular-nums", state === "skipped" && "text-muted-foreground")}
								style={state === "done" ? { color: onHeat(pct) } : undefined}
							>
								{state === "skipped" ? "–" : weight}
							</BaseText>
						</Pressable>
					);
				})}
			</View>
		))}
	</View>
);
