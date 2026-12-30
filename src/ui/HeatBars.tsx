import { LinearGradient } from "expo-linear-gradient";
import { type ReactNode, useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { cn } from "@/lib/utils";
import { Text } from "./Text";
import { heat } from "./theme";

export interface Bar {
	id: string;
	/** Share of max. Second lifts and accessories have none, so they get no heat. */
	pct?: number;
	weight: number;
	reps: string | number;
	state?: "done" | "skipped" | "now" | "todo";
	label: string;
	onPress?: () => void;
}
const FLOOR = 0.35;
const RAMP = Array.from({ length: 12 }, (_, i) => heat(1 - (i / 11) * (1 - FLOOR))) as [string, string, ...string[]];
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
			style={[{ borderRadius: 6, overflow: "hidden", justifyContent: "flex-end", backgroundColor: "#4a3f60" }, style]}
		>
			{children}
		</Animated.View>
	);
}
/** The session as heat: a bar's height and color both show how close the set is to your max. */
export const HeatBars = ({ bars, height }: { bars: Bar[]; height: number }) => (
	<View className="flex-row gap-1.5">
		{bars.map((b, i) => {
			const barHeight = b.pct === undefined ? height : Math.max(8, ((b.pct - FLOOR) / (1 - FLOOR)) * height);
			const isQuiet = b.state === "todo" || b.state === "skipped";
			return (
				<Pressable
					key={b.id}
					role={b.onPress ? "button" : "img"}
					aria-label={b.label}
					disabled={!b.onPress}
					onPress={b.onPress}
					className="min-w-0 flex-1 active:opacity-60"
				>
					<View style={{ height: height, justifyContent: "flex-end" }}>
						<Column to={barHeight} lit={isQuiet ? 0.32 : 1} delay={i * 35}>
							{/* Every bar is a window onto the same scale, so equal heights always match in color. */}
							{b.pct === undefined || b.state === "skipped" ? null : (
								<LinearGradient colors={RAMP} style={{ height: height }} />
							)}
						</Column>
					</View>
					<View className={cn("my-1.5 h-[3px] rounded-full", b.state === "now" && "bg-primary")} />
					<Text variant="strong" center lines={1} soft={isQuiet} className="font-semibold">
						{b.weight || "BW"}
					</Text>
					<Text variant="small" center soft lines={1}>
						{b.state === "skipped" ? "Skip" : `× ${b.reps}`}
					</Text>
				</Pressable>
			);
		})}
	</View>
);
/** A workout's main sets at a glance, for lists. Sets that weren't done leave a gap. */
export const HeatStrip = ({ pcts }: { pcts: (number | null)[] }) => (
	<View aria-hidden className="h-9 flex-row items-end gap-[3px]">
		{pcts.map((p, i) => (
			<View
				key={i}
				className="bg-secondary w-[7px] rounded-[2px]"
				style={
					p === null
						? { height: 3 }
						: { height: Math.max(5, ((p - FLOOR) / (1 - FLOOR)) * 36), backgroundColor: heat(p) }
				}
			/>
		))}
	</View>
);
