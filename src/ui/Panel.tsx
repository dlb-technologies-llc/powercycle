import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text as BaseText } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { Text } from "./Text";
import { heat, onHeat } from "./theme";

/** The block everything sits in: a title, a note, something on the right, then the content. */
export const Panel = ({
	title,
	note,
	side,
	children,
}: {
	title?: string;
	note?: string;
	side?: ReactNode;
	children?: ReactNode;
}) => (
	<Card className="gap-4 p-4">
		{title ? (
			<View className="flex-row items-start justify-between gap-3">
				<View className="min-w-0 flex-1 gap-0.5">
					<Text variant="heading">{title}</Text>
					{note ? (
						<Text variant="small" soft>
							{note}
						</Text>
					) : null}
				</View>
				{side}
			</View>
		) : null}
		{children}
	</Card>
);

/** A card you can open. */
export const Expander = ({
	header,
	open,
	onPress,
	children,
}: {
	header: ReactNode;
	open: boolean;
	onPress: () => void;
	children?: ReactNode;
}) => (
	<Card className="gap-4 p-0">
		<Pressable
			role="button"
			aria-expanded={open}
			onPress={onPress}
			className="active:bg-muted flex-row items-center gap-3 rounded-xl p-4"
		>
			<View className="min-w-0 flex-1">{header}</View>
			{/* Icons take only a size and color from their classes, so the turn goes on a wrapper. */}
			<View className={open ? "rotate-90" : undefined}>
				<Icon as={ChevronRight} className="text-muted-foreground size-5" />
			</View>
		</Pressable>
		{open ? <View className="gap-6 px-4 pb-4">{children}</View> : null}
	</Card>
);

/** Key numbers side by side. `unboxed` drops the frame, for use in a panel. */
export const Stats = ({ items, unboxed }: { items: { label: string; value: string }[]; unboxed?: boolean }) => {
	// Four don't fit across a small phone, so they go in pairs.
	const perRow = items.length === 4 ? 2 : 3;
	const rows = items.filter((_, i) => i % perRow === 0).map((_, i) => items.slice(i * perRow, (i + 1) * perRow));
	return (
		<Card className={cn("gap-4 py-4", unboxed && "border-0 py-0 shadow-none")}>
			{rows.map((row) => (
				<View key={row[0]?.label} className="flex-row">
					{row.map((item, i) => (
						<View
							key={item.label}
							// Three share the row by how long they are, so an hour's time doesn't get cut off.
							className={cn(
								"min-w-0 gap-0.5 px-3",
								perRow === 2 ? "flex-1" : "shrink grow",
								i > 0 && "border-border border-l",
								!i && (unboxed ? "pl-0" : "pl-4"),
							)}
						>
							<Text variant="number" lines={1}>
								{item.value}
							</Text>
							<Text variant="small" soft lines={1}>
								{item.label}
							</Text>
						</View>
					))}
				</View>
			))}
		</Card>
	);
};

/** A small label. With `pct` it takes the color for that share of max. */
export const Tag = ({ children, pct }: { children: string; pct?: number }) => (
	<Badge
		variant={pct === undefined ? "secondary" : "default"}
		className="px-2.5 py-1"
		style={pct === undefined ? undefined : { backgroundColor: heat(pct) }}
	>
		<BaseText className="tabular-nums" style={pct === undefined ? undefined : { color: onHeat(pct) }}>
			{children}
		</BaseText>
	</Badge>
);
