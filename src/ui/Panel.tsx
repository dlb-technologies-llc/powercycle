import { ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { T } from "./Text";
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
					<T as="heading">{title}</T>
					{note ? (
						<T as="small" soft>
							{note}
						</T>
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
	head,
	open,
	onPress,
	children,
}: {
	head: ReactNode;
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
			<View className="min-w-0 flex-1">{head}</View>
			<Icon as={ChevronRight} className={cn("text-muted-foreground size-5", open && "rotate-90")} />
		</Pressable>
		{open ? <View className="gap-6 px-4 pb-4">{children}</View> : null}
	</Card>
);

/** Key numbers side by side. `inside` drops the box, for use in a panel. */
export const Stats = ({ items, inside }: { items: { label: string; value: string }[]; inside?: boolean }) => (
	<Card className={cn("flex-row gap-0 py-4", inside && "border-0 py-0")}>
		{items.map((x, i) => (
			<View
				key={x.label}
				className={cn("min-w-0 flex-1 gap-0.5 px-4", i > 0 && "border-border border-l", inside && !i && "pl-0")}
			>
				<T as="load" lines={1}>
					{x.value}
				</T>
				<T as="small" soft lines={1}>
					{x.label}
				</T>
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
		<Text className="tabular-nums" style={pct === undefined ? undefined : { color: onHeat(pct) }}>
			{children}
		</Text>
	</Badge>
);
