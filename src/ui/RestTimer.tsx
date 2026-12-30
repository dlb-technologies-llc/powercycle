import { useWindowDimensions, View } from "react-native";
import { Progress } from "@/components/ui/progress";
import { clock } from "./format";
import { T } from "./Text";

/** One number, as big as the screen allows, with what it means beside it. */
export function Hero({ value, unit, label }: { value: string; unit: string; label?: string }) {
	const short = useWindowDimensions().height < 700;
	const size =
		value.length > 5
			? "title"
			: short
				? "heroShort"
				: value.length > 4 || (value.length > 3 && !value.includes(":"))
					? "heroLong"
					: "hero";
	return (
		<View role={label ? "heading" : "timer"} aria-label={label} className="flex-row items-baseline gap-1">
			<T as={size} lines={1} plain>
				{value}
			</T>
			<T as="heading" soft plain>
				{unit}
			</T>
		</View>
	);
}
/** Counts down, then keeps counting up until you start the next set. */
export const RestTimer = ({ left, over, total }: { left: number; over: number; total: number }) => (
	<View className="gap-2">
		<Hero value={left > 0 ? clock(Math.ceil(left)) : `+${clock(over)}`} unit={left > 0 ? "rest" : "over"} />
		<Progress
			value={Math.min(100, (left / total) * 100)}
			className="bg-secondary h-1.5"
			indicatorClassName="bg-primary"
		/>
	</View>
);
