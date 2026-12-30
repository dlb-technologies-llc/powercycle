import { Pressable, View } from "react-native";
import { Text as BaseText } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { Row } from "./layout";
import { Text } from "./Text";

/** One line you can pick. `multiple` means you can have several on at once. */
export const ChoiceRow = ({
	label,
	detail,
	selected,
	multiple,
	onPress,
}: {
	label: string;
	detail?: string;
	selected: boolean;
	multiple?: boolean;
	onPress: () => void;
}) => (
	<Pressable
		role={multiple ? "checkbox" : "radio"}
		aria-label={label}
		aria-checked={selected}
		onPress={onPress}
		className="h-12 flex-row items-center gap-3 active:opacity-60"
	>
		<View
			className={cn(
				"border-input size-5 items-center justify-center border",
				multiple ? "rounded-sm" : "rounded-full",
				selected && "bg-primary border-primary",
			)}
		>
			{selected ? (
				<View className={cn("bg-primary-foreground size-2", multiple ? "rounded-[2px]" : "rounded-full")} />
			) : null}
		</View>
		<Text variant="strong" lines={1} soft={!selected} className="flex-1">
			{label}
		</Text>
		{detail ? (
			<Text variant={selected ? "strong" : "body"} soft={!selected}>
				{detail}
			</Text>
		) : null}
	</Pressable>
);

/** Pick one value from a short scale, with the target range marked. Tapping your pick clears it. */
export const ScalePicker = ({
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
			<Text variant="small" soft>
				{title}
			</Text>
			{note ? (
				<Text variant="small" soft>
					{note}
				</Text>
			) : null}
		</Row>
		<View role="radiogroup" className="bg-background border-input h-12 flex-row overflow-hidden rounded-md border">
			{values.map((n, i) => {
				const isPicked = n === value;
				const isTarget = n >= low && n <= high;
				return (
					<Pressable
						key={n}
						role="radio"
						aria-label={`${title} ${n}`}
						aria-checked={isPicked}
						onPress={() => onChange(isPicked ? null : n)}
						className={cn(
							"active:bg-accent flex-1 items-center justify-center",
							i > 0 && "border-input border-l",
							isTarget && "bg-secondary",
							isPicked && "bg-primary",
						)}
					>
						<BaseText
							className={cn(
								"text-muted-foreground text-[17px] font-semibold tabular-nums",
								isTarget && "text-foreground",
								isPicked && "text-primary-foreground",
							)}
						>
							{n}
						</BaseText>
					</Pressable>
				);
			})}
		</View>
	</View>
);
