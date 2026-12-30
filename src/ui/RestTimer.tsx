import { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { Progress } from "@/components/ui/progress";
import type { Rest } from "../engine/types";
import { restTime } from "./format";
import { Text } from "./Text";

/** One number, as big as the screen allows, with what it means beside it. */
export function BigNumber({ value, unit, label }: { value: string; unit: string; label?: string }) {
	const isShort = useWindowDimensions().height < 700;
	const size =
		value.length > 5
			? "title"
			: isShort
				? "heroShort"
				: value.length > 4 || (value.length > 3 && !value.includes(":"))
					? "heroLong"
					: "hero";
	return (
		<View role={label ? "heading" : "timer"} aria-label={label} className="flex-row items-baseline gap-1">
			<Text variant={size} lines={1} plain>
				{value}
			</Text>
			<Text variant="heading" soft plain>
				{unit}
			</Text>
		</View>
	);
}
/** Counts down, then keeps counting up until you start the next set. Only this redraws as time passes. */
export function RestTimer({ rest: { endsAt, total } }: { rest: Rest }) {
	// Counts from saved times, so it survives a lock or restart.
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 250);
		return () => clearInterval(timer);
	}, []);
	const left = Math.max(0, (endsAt - now) / 1000);
	const over = Math.max(0, (now - endsAt) / 1000);
	return (
		<View className="gap-2">
			<BigNumber
				value={left > 0 ? restTime(Math.ceil(left)) : `+${restTime(over)}`}
				unit={left > 0 ? "rest" : "over"}
			/>
			<Progress
				value={Math.min(100, (left / total) * 100)}
				className="bg-secondary h-1.5"
				indicatorClassName="bg-primary"
			/>
		</View>
	);
}
