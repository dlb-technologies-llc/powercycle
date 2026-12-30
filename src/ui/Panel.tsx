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
			<Icon as={ChevronRight} className={cn("text-muted-foreground size-5", open && "rotate-90")} />
		</Pressable>
		{open ? <View className="gap-6 px-4 pb-4">{children}</View> : null}
	</Card>
);

/** Key numbers side by side. `unboxed` drops the frame, for use in a panel. */
export const Stats = ({ items, unboxed }: { items: { label: string; value: string }[]; unboxed?: boolean }) => (
	<Card className={cn("flex-row gap-0 py-4", unboxed && "border-0 py-0")}>
		{items.map((item, i) => (
			<View
				key={item.label}
				className={cn("min-w-0 flex-1 gap-0.5 px-4", i > 0 && "border-border border-l", unboxed && !i && "pl-0")}
			>
				<Text variant="number" lines={1}>
					{item.value}
				</Text>
				<Text variant="small" soft lines={1}>
					{item.label}
				</Text>
			</View>
		))}
	</Card>
);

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
