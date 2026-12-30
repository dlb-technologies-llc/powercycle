import type { LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button as BaseButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { heat, onHeat } from "./theme";

export type ButtonProps = {
	label: string;
	onPress: () => void;
	icon?: LucideIcon;
	/** What a screen reader says, when the label alone isn't enough. */
	hint?: string;
	/** Colors the button by how heavy the set is, as a share of max. */
	pct?: number;
	kind?: "action" | "control" | "selected" | "danger" | "quiet";
	/** Hug the label instead of filling the row. */
	hug?: boolean;
	disabled?: boolean;
};
const VARIANT = {
	action: "default",
	selected: "default",
	control: "outline",
	danger: "outline",
	quiet: "ghost",
} as const;
export function Button({ label, onPress, icon, hint, kind = "control", hug, pct, disabled }: ButtonProps) {
	const print = pct === undefined ? undefined : { color: onHeat(pct) };
	return (
		<BaseButton
			variant={VARIANT[kind]}
			size={kind === "action" ? "lg" : hug ? "sm" : "default"}
			aria-label={hint ?? label}
			aria-pressed={kind === "selected" ? true : undefined}
			disabled={disabled}
			onPress={onPress}
			className={cn("active:scale-[0.98]", !hug && "min-w-0 flex-1 px-2")}
			style={pct === undefined ? undefined : { backgroundColor: heat(pct) }}
		>
			{icon ? (
				<Icon as={icon} className={cn("size-[18px]", kind === "danger" && "text-destructive")} {...print} />
			) : null}
			<Text
				numberOfLines={1}
				className={cn(kind === "action" && "text-[17px] font-semibold", kind === "danger" && "text-destructive")}
				style={print}
			>
				{label}
			</Text>
		</BaseButton>
	);
}
/** A full-width button on its own line. */
export const WideButton = (props: ButtonProps) => (
	<View className="flex-row">
		<Button {...props} />
	</View>
);
export const IconButton = ({ icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) => (
	<BaseButton variant="ghost" size="icon" aria-label={label} onPress={onPress}>
		<Icon as={icon} className="text-muted-foreground size-[22px]" />
	</BaseButton>
);
/** Destructive buttons ask once, in place. */
export function Confirm({
	label,
	sure,
	icon,
	onPress,
}: {
	label: string;
	sure: string;
	icon?: LucideIcon;
	onPress: () => void;
}) {
	const [asked, setAsked] = useState(false);
	useEffect(() => {
		if (!asked) return;
		const t = setTimeout(() => setAsked(false), 4000);
		return () => clearTimeout(t);
	}, [asked]);
	return (
		<WideButton
			kind="danger"
			icon={icon}
			label={asked ? sure : label}
			onPress={() => (asked ? onPress() : setAsked(true))}
		/>
	);
}
