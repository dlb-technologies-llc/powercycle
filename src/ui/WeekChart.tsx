import { useState } from "react";
import { Pressable, View } from "react-native";
import { cn } from "@/lib/utils";
import { type TrainingWeek, weekMs } from "../engine/progress";
import { axisTicks } from "./chart-axis";
import { hoursAndMinutes, shortDate } from "./format";
import { Row } from "./layout";
import { Text } from "./Text";
import { CHART_PARTS } from "./theme";

const HOUR = 3_600_000;
const STEPS = [HOUR / 4, HOUR / 2, HOUR, 2 * HOUR, 5 * HOUR, 10 * HOUR];
const HEIGHT = 136;
const PARTS = [
	{ label: "Lifting", of: (week: TrainingWeek) => week.liftingMs, color: CHART_PARTS[0] },
	{ label: "Walking", of: (week: TrainingWeek) => week.walkingMs, color: CHART_PARTS[1] },
	{ label: "Cardio", of: (week: TrainingWeek) => week.cardioMs, color: CHART_PARTS[2] },
];
const spokenWeek = (week: TrainingWeek, name: string) =>
	`${name}, ${hoursAndMinutes(weekMs(week))}${PARTS.filter((part) => part.of(week))
		.map((part) => `, ${part.label.toLowerCase()} ${hoursAndMinutes(part.of(week))}`)
		.join("")}`;

/**
 * Time spent training each week, this week last. Tap a week for its numbers, which also name the parts of the bars.
 * There's always room for `slots` weeks, so a first week looks like the start of something.
 */
export function WeekChart({ weeks, slots }: { weeks: TrainingWeek[]; slots: number }) {
	const [picked, setPicked] = useState<number | null>(null);
	const thisWeek = weeks.at(-1);
	const current = weeks.find((week) => week.start === picked) ?? thisWeek;
	if (!thisWeek || !current) return null;
	const nameOf = (week: TrainingWeek) => (week === thisWeek ? "This week so far" : `Week of ${shortDate(week.start)}`);
	const ticks = axisTicks(0, Math.max(...weeks.map(weekMs)), STEPS, 3);
	const full = ticks.at(-1) ?? HOUR;
	const heightOf = (ms: number) => (ms / full) * HEIGHT;
	return (
		<View className="gap-3">
			<View className="flex-row gap-2">
				<View aria-hidden className="w-8" style={{ height: HEIGHT }}>
					{ticks.map((tick) => (
						<View key={tick} className="absolute right-0" style={{ bottom: heightOf(tick) - 9 }}>
							<Text variant="small" soft>
								{tick === 0 ? "0" : full < 2 * HOUR ? `${tick / 60_000} m` : `${tick / HOUR} h`}
							</Text>
						</View>
					))}
				</View>
				<View className="min-w-0 flex-1">
					<View style={{ height: HEIGHT }}>
						{ticks.map((tick) => (
							<View
								key={tick}
								className="bg-border absolute right-0 left-0 h-px"
								style={{ bottom: heightOf(tick) - (tick ? 1 : 0) }}
							/>
						))}
						<View className="absolute inset-0 flex-row">
							{Array.from({ length: slots - weeks.length }, (_, i) => (
								<View key={i} className="flex-1" />
							))}
							{weeks.map((week) => (
								<Pressable
									key={week.start}
									role="button"
									aria-label={spokenWeek(week, nameOf(week))}
									aria-pressed={week === current}
									accessibilityState={{ selected: week === current }}
									// The mark under the bar is part of the target.
									hitSlop={{ bottom: 12 }}
									onPress={() => setPicked(week.start)}
									className="flex-1 items-center justify-end active:opacity-60"
								>
									<View className="w-5 flex-col-reverse gap-0.5 overflow-hidden rounded-t">
										{PARTS.filter((part) => part.of(week)).map((part) => (
											<View key={part.label} style={{ height: heightOf(part.of(week)), backgroundColor: part.color }} />
										))}
									</View>
								</Pressable>
							))}
						</View>
					</View>
					<View aria-hidden className="flex-row pt-1.5">
						{Array.from({ length: slots }, (_, i) => (
							<View key={i} className="flex-1 items-center">
								<View
									className={cn(
										"h-[3px] w-5 rounded-full",
										weeks[i - slots + weeks.length] === current && "bg-primary",
									)}
								/>
							</View>
						))}
					</View>
					<View aria-hidden className="flex-row justify-between pt-1">
						<Text variant="small" soft>
							{weeks[0] && weeks.length === slots ? shortDate(weeks[0].start) : ""}
						</Text>
						<Text variant="small" soft>
							This week
						</Text>
					</View>
				</View>
			</View>
			<View aria-live="polite" className="gap-3">
				<Row>
					<Text variant="strong">{nameOf(current)}</Text>
					<Text variant="strong">{hoursAndMinutes(weekMs(current))}</Text>
				</Row>
				<View className="flex-row gap-3">
					{PARTS.map((part) => (
						<View key={part.label} className="min-w-0 flex-1">
							<View className="flex-row items-center gap-1.5">
								<View className="size-2.5 rounded-[3px]" style={{ backgroundColor: part.color }} />
								<Text variant="small" soft lines={1}>
									{part.label}
								</Text>
							</View>
							<Text lines={1}>{part.of(current) ? hoursAndMinutes(part.of(current)) : "–"}</Text>
						</View>
					))}
				</View>
			</View>
		</View>
	);
}
