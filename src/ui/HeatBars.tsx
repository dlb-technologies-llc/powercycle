import { LinearGradient } from "expo-linear-gradient";
import { memo, type ReactNode, useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { cn } from "@/lib/utils";
import { Text } from "./Text";
import { heat, PLAIN_BAR } from "./theme";

export interface Bar {
	id: string;
	/** Share of max. Second lifts and accessories have none, so they get no heat. */
	pct?: number;
	weight: number;
	reps: string | number;
	state?: "done" | "skipped" | "now" | "todo";
	label: string;
}
// Below this share of max a bar has no height, so the differences between working weights show.
const FLOOR = 0.35;
const heightFor = (pct: number, full: number, least: number) => Math.max(least, ((pct - FLOOR) / (1 - FLOOR)) * full);
/** The color scale from the top of a full bar to its foot. */
const rampColor = (step: number) => heat(1 - (step / 11) * (1 - FLOOR));
const RAMP = [rampColor(0), rampColor(1), ...Array.from({ length: 10 }, (_, i) => rampColor(i + 2))] as const;
const EASE = { duration: 420, easing: Easing.out(Easing.cubic) };

/** Grows to its height, and lights up once the set is done. */
function Column({ to, lit, delay, children }: { to: number; lit: number; delay: number; children: ReactNode }) {
	const height = useSharedValue(0);
	const opacity = useSharedValue(lit);
	useEffect(() => {
		height.set(withDelay(delay, withTiming(to, EASE)));
		opacity.set(withTiming(lit, EASE));
	}, [to, lit, delay, height, opacity]);
	const style = useAnimatedStyle(() => ({ height: height.get(), opacity: opacity.get() }));
	return (
		<Animated.View
			style={[{ borderRadius: 6, overflow: "hidden", justifyContent: "flex-end", backgroundColor: PLAIN_BAR }, style]}
		>
			{children}
		</Animated.View>
	);
}
type HeatBarProps = Bar & { height: number; delay: number; onPick?: (id: string) => void };
/** Takes plain values, so a bar only redraws when its own set changes, not on every tick of the rest timer. */
const HeatBar = memo(function HeatBar({ id, onPick, pct, weight, reps, state, label, height, delay }: HeatBarProps) {
	const canPick = !!onPick && (state === "done" || state === "skipped");
	const isQuiet = state === "todo" || state === "skipped";
	return (
		<Pressable
			role={canPick ? "button" : "img"}
			aria-label={label}
			disabled={!canPick}
			onPress={canPick ? () => onPick(id) : undefined}
			className="min-w-0 flex-1 active:opacity-60"
		>
			<View style={{ height, justifyContent: "flex-end" }}>
				<Column to={pct === undefined ? height : heightFor(pct, height, 8)} lit={isQuiet ? 0.32 : 1} delay={delay}>
					{/* Every bar is a window onto the same scale, so equal heights always match in color. */}
					{pct === undefined || state === "skipped" ? null : <LinearGradient colors={RAMP} style={{ height }} />}
				</Column>
			</View>
			<View className={cn("my-1.5 h-[3px] rounded-full", state === "now" && "bg-primary")} />
			<Text variant="strong" center lines={1} soft={isQuiet} className="font-semibold">
				{weight || "BW"}
			</Text>
			<Text variant="small" center soft lines={1}>
				{state === "skipped" ? "Skip" : `× ${reps}`}
			</Text>
		</Pressable>
	);
});
/**
 * The session as heat: a bar's height and color both show how close the set is to your max.
 * With `onPick`, sets you've finished with can be tapped. Pass it the same function each time.
 */
export const HeatBars = ({ bars, height, onPick }: { bars: Bar[]; height: number; onPick?: (id: string) => void }) => (
	<View className="flex-row gap-1.5">
		{bars.map((bar, i) => (
			<HeatBar key={bar.id} {...bar} height={height} delay={i * 35} onPick={onPick} />
		))}
	</View>
);
/** A workout's main sets at a glance, for lists. Sets that weren't done leave a gap. */
export const HeatStrip = ({ pcts }: { pcts: (number | null)[] }) => (
	<View aria-hidden className="h-9 flex-row items-end gap-[3px]">
		{pcts.map((pct, i) => (
			<View
				key={i}
				className="bg-secondary w-[7px] rounded-[2px]"
				style={pct === null ? { height: 3 } : { height: heightFor(pct, 36, 5), backgroundColor: heat(pct) }}
			/>
		))}
	</View>
);
