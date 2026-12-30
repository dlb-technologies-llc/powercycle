import { Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { Row } from "./layout";
import { T } from "./Text";

/** One line you can pick. `many` means you can have several on at once. */
export const Choice = ({
	label,
	detail,
	on,
	many,
	onPress,
}: {
	label: string;
	detail?: string;
	on: boolean;
	many?: boolean;
	onPress: () => void;
}) => (
	<Pressable
		role={many ? "checkbox" : "radio"}
		aria-label={label}
		aria-checked={on}
		onPress={onPress}
		className="h-12 flex-row items-center gap-3 active:opacity-60"
	>
		<View
			className={cn(
				"border-input size-5 items-center justify-center border",
				many ? "rounded-sm" : "rounded-full",
				on && "bg-primary border-primary",
			)}
		>
			{on ? <View className={cn("bg-primary-foreground size-2", many ? "rounded-[2px]" : "rounded-full")} /> : null}
		</View>
		<T as="strong" lines={1} soft={!on} className="flex-1">
			{label}
		</T>
		{detail ? (
			<T as={on ? "strong" : "body"} soft={!on}>
				{detail}
			</T>
		) : null}
	</Pressable>
);

/** Pick one value from a short scale, with the target range marked. Tapping your pick clears it. */
export const Scale = ({
	title,
	note,
	values,
	target: [low, high],
	value,
	onChange,
}: {
	title: string;
	note?: string;
	values: number[];
	target: [number, number];
	value: number | null;
	onChange: (n: number | null) => void;
}) => (
	<View className="gap-1.5">
		<Row>
			<T as="small" soft>
				{title}
			</T>
			{note ? (
				<T as="small" soft>
					{note}
				</T>
			) : null}
		</Row>
		<View role="radiogroup" className="bg-background border-input h-12 flex-row overflow-hidden rounded-md border">
			{values.map((n, i) => {
				const on = n === value;
				const aim = n >= low && n <= high;
				return (
					<Pressable
						key={n}
						role="radio"
						aria-label={`${title} ${n}`}
						aria-checked={on}
						onPress={() => onChange(on ? null : n)}
						className={cn(
							"active:bg-accent flex-1 items-center justify-center",
							i > 0 && "border-input border-l",
							aim && "bg-secondary",
							on && "bg-primary",
						)}
					>
						<Text
							className={cn(
								"text-muted-foreground text-[17px] font-semibold tabular-nums",
								aim && "text-foreground",
								on && "text-primary-foreground",
							)}
						>
							{n}
						</Text>
					</Pressable>
				);
			})}
		</View>
	</View>
);
