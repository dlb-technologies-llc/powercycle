import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { roundGoal, type SlotState } from "../engine/query";
import type { Cycle } from "../engine/types";
import { T } from "./Text";
import { heat, onHeat } from "./theme";

type Spot = { round: number; day: number };
const SHORT = { squat: "Squat", bench: "Bench", deadlift: "Deadlift", press: "Press" };
/** The whole cycle, already worked out: the top weight of every workout. */
export const CycleTable = ({
	cycle,
	top,
	state,
	at,
	disabled,
	onPick,
}: {
	cycle: Cycle;
	top: (round: number, day: number) => { weight: number; pct: number };
	state: (round: number, day: number) => SlotState;
	at: Spot | null;
	disabled: boolean;
	onPick: (at: Spot) => void;
}) => (
	<View className="gap-1.5">
		<View className="flex-row gap-1.5">
			<View className="w-[58px]" />
			{cycle.program.days.map((x) => (
				<View key={x.lift} className="min-w-0 flex-1">
					<T as="small" center soft lines={1}>
						{SHORT[x.lift]}
					</T>
				</View>
			))}
		</View>
		{cycle.program.rounds.map((r, round) => (
			<View key={r.name} className="flex-row items-center gap-1.5">
				<View className="w-[58px]">
					<T as="small">{`Round ${round + 1}`}</T>
					<T as="small" soft>
						{roundGoal(r.sets).short}
					</T>
				</View>
				{cycle.program.days.map((x, day) => {
					const s = state(round, day);
					const { weight, pct } = top(round, day);
					const here = at?.round === round && at.day === day;
					return (
						<Pressable
							key={x.lift}
							role="button"
							aria-label={`Round ${round + 1}, ${x.name}, ${s === "done" ? "done" : s === "passed" ? "skipped" : "to do"}`}
							disabled={disabled}
							onPress={() => onPick({ round, day })}
							className={cn(
								"bg-muted h-11 min-w-0 flex-1 items-center justify-center rounded-md border-2 border-transparent active:opacity-60",
								here && "border-primary",
							)}
							style={s === "done" ? { backgroundColor: heat(pct) } : undefined}
						>
							<Text
								className={cn("text-[15px] font-semibold tabular-nums", s === "passed" && "text-muted-foreground")}
								style={s === "done" ? { color: onHeat(pct) } : undefined}
							>
								{s === "passed" ? "–" : weight}
							</Text>
						</Pressable>
					);
				})}
			</View>
		))}
	</View>
);
