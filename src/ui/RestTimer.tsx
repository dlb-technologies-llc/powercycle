import { useWindowDimensions, View } from "react-native";
import { Progress } from "@/components/ui/progress";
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
/** Counts down, then keeps counting up until you start the next set. All in seconds. */
export const RestTimer = ({ left, over, total }: { left: number; over: number; total: number }) => (
	<View className="gap-2">
		<BigNumber value={left > 0 ? restTime(Math.ceil(left)) : `+${restTime(over)}`} unit={left > 0 ? "rest" : "over"} />
		<Progress
			value={Math.min(100, (left / total) * 100)}
			className="bg-secondary h-1.5"
			indicatorClassName="bg-primary"
		/>
	</View>
);
