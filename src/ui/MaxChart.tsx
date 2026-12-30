import { useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";
import type { MaxEstimate } from "../engine/estimated-max";
import type { Unit } from "../engine/types";
import { axisTicks } from "./chart-axis";
import { load, shortDate } from "./format";
import { Row } from "./layout";
import { Text } from "./Text";
import { CHART_BACKGROUND, CHART_GRID, CHART_LINE, LIGHT } from "./theme";

const percent = (share: number): `${number}%` => `${share * 100}%`;
/** Where each point sits from left to right, by date, as a share of the width. A little room is left for its dot. */
function placesInTime(points: MaxEstimate[], from: number, to: number, margin: number) {
	const across = (at: number) => (to > from ? (at - from) / (to - from) : 0.5);
	return points.map((point) => margin + across(point.at) * (1 - 2 * margin));
}
/** The line itself. It's drawn in pieces because only those take a share of the width. */
const Trend = ({ xs, ys }: { xs: number[]; ys: number[] }) =>
	xs
		.slice(1)
		.map((x, i) => (
			<Line
				key={x}
				x1={percent(xs[i] ?? x)}
				y1={ys[i]}
				x2={percent(x)}
				y2={ys[i + 1]}
				stroke={CHART_LINE}
				strokeWidth={2}
				strokeLinecap="round"
			/>
		));

const SPARK = 36;
/** The least a small line's height stands for, so one step of weight doesn't look like a leap. */
const SPARK_RANGE = 0.15;
/** One lift at a glance. Lines beside each other share their dates, given as `from` and `to`. */
export function MaxSparkline({ points, from, to }: { points: MaxEstimate[]; from: number; to: number }) {
	const maxes = points.map((point) => point.max);
	const [low, high] = [Math.min(...maxes), Math.max(...maxes)];
	const range = Math.max(high - low, high * SPARK_RANGE);
	const xs = placesInTime(points, from, to, 0.08);
	const ys = maxes.map((max) => SPARK / 2 - ((max - (low + high) / 2) / range) * (SPARK - 10));
	return (
		<View aria-hidden className="h-9 w-14">
			<Svg width="100%" height={SPARK}>
				<Trend xs={xs} ys={ys} />
				<Circle cx={percent(xs.at(-1) ?? 0.5)} cy={ys.at(-1)} r={4} fill={LIGHT} />
			</Svg>
		</View>
	);
}

const HEIGHT = 168;
const EDGE = 8;
const WEIGHT_STEPS = [5, 10, 20, 25, 50, 100, 200];
/** A lift's estimated max over time. Tap near a point to see the set it came from. */
export function MaxChart({ name, points, unit }: { name: string; points: MaxEstimate[]; unit: Unit }) {
	const [picked, setPicked] = useState<number | null>(null);
	const first = points[0];
	const last = points.at(-1);
	const current = points.find((point) => point.at === picked) ?? last;
	if (!first || !last || !current) return null;
	const maxes = points.map((point) => point.max);
	const highest = Math.max(...maxes);
	const ticks = axisTicks(Math.min(...maxes) - 1, highest + 1, WEIGHT_STEPS);
	const [bottom, top] = [ticks[0] ?? 0, ticks.at(-1) ?? 1];
	const y = (weight: number) => EDGE + ((top - weight) / (top - bottom)) * (HEIGHT - 2 * EDGE);
	const xs = placesInTime(points, first.at, last.at, 0.03);
	const currentX = percent(xs[points.indexOf(current)] ?? 0.5);
	const summary = `${name}, estimated max, from ${first.max} ${unit} on ${shortDate(first.at)} to ${last.max} ${unit} on ${shortDate(last.at)}. Highest ${highest} ${unit}.`;
	const readout = (
		<View aria-live="polite">
			<Row>
				<Text variant="strong">{`${current.max} ${unit} estimated max`}</Text>
				<Text variant="small" soft>
					{shortDate(current.at)}
				</Text>
			</Row>
			<Text variant="small" soft>
				{`From ${from(current)}`}
			</Text>
		</View>
	);
	// One estimate isn't a line yet, so there's nothing to draw.
	if (first === last) return readout;
	return (
		<View className="gap-2">
			{readout}
			<View className="flex-row gap-2">
				<View aria-hidden className="w-8" style={{ height: HEIGHT }}>
					{ticks.map((tick) => (
						<View key={tick} className="absolute right-0" style={{ top: y(tick) - 9 }}>
							<Text variant="small" soft>
								{tick}
							</Text>
						</View>
					))}
				</View>
				<View className="min-w-0 flex-1">
					<View style={{ height: HEIGHT }}>
						<View role="img" aria-label={summary} className="absolute inset-0">
							<Svg width="100%" height={HEIGHT}>
								{ticks.map((tick) => (
									<Line key={tick} x1="0%" x2="100%" y1={y(tick)} y2={y(tick)} stroke={CHART_GRID} strokeWidth={1} />
								))}
								<Line x1={currentX} x2={currentX} y1={0} y2={HEIGHT} stroke={CHART_LINE} strokeWidth={1} />
								<Trend xs={xs} ys={maxes.map(y)} />
								{points.map((point, i) => (
									<Circle
										key={point.at}
										cx={percent(xs[i] ?? 0)}
										cy={y(point.max)}
										r={point === current ? 6 : 4}
										fill={point === current ? LIGHT : CHART_LINE}
										stroke={CHART_BACKGROUND}
										strokeWidth={2}
									/>
								))}
							</Svg>
						</View>
						<View className="absolute inset-0 flex-row">
							{points.map((point, i) => {
								// Each point answers for everything nearer to it than to the next one.
								const x = xs[i] ?? 0;
								const start = i ? ((xs[i - 1] ?? 0) + x) / 2 : 0;
								const end = i < points.length - 1 ? (x + (xs[i + 1] ?? 1)) / 2 : 1;
								return (
									<Pressable
										key={point.at}
										role="button"
										aria-label={`${shortDate(point.at)}, ${point.max} ${unit}, from ${from(point)}`}
										aria-pressed={point === current}
										accessibilityState={{ selected: point === current }}
										onPress={() => setPicked(point.at)}
										style={{ width: percent(end - start) }}
									/>
								);
							})}
						</View>
					</View>
					<View aria-hidden className="flex-row justify-between pt-1">
						<Text variant="small" soft>
							{shortDate(first.at)}
						</Text>
						<Text variant="small" soft>
							{shortDate(last.at)}
						</Text>
					</View>
				</View>
			</View>
		</View>
	);
}
/** The set behind an estimate, in the unit it was lifted in. */
const from = ({ from: set }: MaxEstimate) =>
	`${load(`${set.weight} ${set.unit}`, set.reps)}${set.rpe === null ? "" : ` at RPE ${set.rpe}`}`;
