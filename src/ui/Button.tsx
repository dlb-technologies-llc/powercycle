import type { LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button as BaseButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Text as BaseText } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { heat, onHeat } from "./theme";

export type ButtonProps = {
	label: string;
	onPress: () => void;
	icon?: LucideIcon;
	/** What a screen reader says, when the label alone isn't enough. */
	spokenLabel?: string;
	/** Colors the button by how heavy the set is, as a share of max. */
	pct?: number;
	variant?: "action" | "control" | "selected" | "danger" | "quiet";
	/** Only as wide as its label, instead of filling the row. */
	compact?: boolean;
	disabled?: boolean;
};
const BASE_VARIANT = {
	action: "default",
	selected: "default",
	control: "outline",
	danger: "outline",
	quiet: "ghost",
} as const;
export function Button({
	label,
	onPress,
	icon,
	spokenLabel,
	variant = "control",
	compact,
	pct,
	disabled,
}: ButtonProps) {
	const textStyle = pct === undefined ? undefined : { color: onHeat(pct) };
	return (
		<BaseButton
			variant={BASE_VARIANT[variant]}
			size={variant === "action" ? "lg" : compact ? "sm" : "default"}
			aria-label={spokenLabel ?? label}
			aria-pressed={variant === "selected" ? true : undefined}
			// Android has no "pressed", so TalkBack hears "selected" instead.
			accessibilityState={variant === "selected" ? { selected: true } : undefined}
			// Brings the smaller button up to a 48dp target.
			hitSlop={compact ? 4 : undefined}
			disabled={disabled}
			onPress={onPress}
			className={cn("active:scale-[0.98]", !compact && "min-w-0 flex-1 px-2")}
			style={pct === undefined ? undefined : { backgroundColor: heat(pct) }}
		>
			{icon ? (
				<Icon as={icon} className={cn("size-[18px]", variant === "danger" && "text-destructive")} {...textStyle} />
			) : null}
			<BaseText
				numberOfLines={1}
				className={cn(variant === "action" && "text-[17px] font-semibold", variant === "danger" && "text-destructive")}
				style={textStyle}
			>
				{label}
			</BaseText>
		</BaseButton>
	);
}
/** A full-width button on its own line. */
export const WideButton = (props: ButtonProps) => (
	<View className="flex-row">
		<Button {...props} />
	</View>
);
export interface IconButtonProps {
	icon: LucideIcon;
	label: string;
	onPress: () => void;
}
export const IconButton = ({ icon, label, onPress }: IconButtonProps) => (
	<BaseButton variant="ghost" size="icon" aria-label={label} onPress={onPress} hitSlop={2}>
		<Icon as={icon} className="text-muted-foreground size-[22px]" />
	</BaseButton>
);
/** Destructive buttons ask once, in place. */
export function ConfirmButton({
	label,
	confirmLabel,
	icon,
	onPress,
}: {
	label: string;
	/** Shown after the first tap. */
	confirmLabel: string;
	icon?: LucideIcon;
	onPress: () => void;
}) {
	const [isAsking, setIsAsking] = useState(false);
	useEffect(() => {
		if (!isAsking) return;
		const timer = setTimeout(() => setIsAsking(false), 4000);
		return () => clearTimeout(timer);
	}, [isAsking]);
	return (
		<WideButton
			variant="danger"
			icon={icon}
			label={isAsking ? confirmLabel : label}
			onPress={() => (isAsking ? onPress() : setIsAsking(true))}
		/>
	);
}
