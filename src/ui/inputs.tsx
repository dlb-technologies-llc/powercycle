import { type LucideIcon, Minus, Plus } from "lucide-react-native";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Text } from "./Text";

const parse = (t: string) => {
	const n = Number(t.replace(",", "."));
	return t.trim() !== "" && Number.isFinite(n) && n >= 0 && n < 10_000 ? n : null;
};
const Nudge = ({ icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) => (
	<Pressable
		role="button"
		aria-label={label}
		onPress={onPress}
		className="active:bg-accent h-full w-11 items-center justify-center"
	>
		<Icon as={icon} className="text-muted-foreground size-[18px]" />
	</Pressable>
);
type StepperProps = {
	value: number;
	onChange: (n: number) => void;
	label: string;
	step: number;
	whole?: boolean;
	min?: number;
};
/** A number you can nudge, or tap and type over. Every change is kept at once. */
export function Stepper({ value, onChange, label, step, whole, min = 0 }: StepperProps) {
	// Typing starts from empty with the old number as a hint. Selecting the text instead
	// loses digits on Android, which reselects it on every keystroke.
	const [draft, setDraft] = useState<string | null>(null);
	const input = useRef<ComponentRef<typeof TextInput>>(null);
	const typing = draft !== null;
	// Android's back button hides the keyboard but leaves the field focused, so the next
	// tap would add digits to the old number instead of starting fresh.
	useEffect(() => {
		if (!typing) return;
		const sub = Keyboard.addListener("keyboardDidHide", () => input.current?.blur());
		return () => sub.remove();
	}, [typing]);
	const nudge = (by: number) => {
		setDraft(null);
		onChange(Math.max(min, Number((value + by).toFixed(2))));
	};
	return (
		<View
			className={cn(
				"bg-background border-input h-12 flex-row overflow-hidden rounded-md border",
				typing && "border-ring",
			)}
		>
			<Nudge icon={Minus} label={`Less ${label}`} onPress={() => nudge(-step)} />
			<TextInput
				ref={input}
				aria-label={label}
				inputMode={whole ? "numeric" : "decimal"}
				maxFontSizeMultiplier={1.1}
				placeholder={String(value)}
				placeholderTextColor="#6f6483"
				value={draft ?? String(value)}
				onFocus={() => setDraft("")}
				onBlur={() => setDraft(null)}
				onChangeText={(t) => {
					setDraft(t);
					const n = parse(t);
					if (n !== null && n >= min) onChange(whole ? Math.round(n) : n);
				}}
				className="text-foreground min-w-0 flex-1 p-0 text-center text-[18px] font-semibold tabular-nums outline-none"
			/>
			<Nudge icon={Plus} label={`More ${label}`} onPress={() => nudge(step)} />
		</View>
	);
}
/** A labelled number on one line. */
export const NumberRow = ({ title, note, ...props }: StepperProps & { title: string; note?: string }) => (
	<View className="flex-row items-center gap-4 py-3">
		<View className="min-w-0 flex-1">
			<Text variant="strong">{title}</Text>
			{note ? (
				<Text variant="small" soft>
					{note}
				</Text>
			) : null}
		</View>
		<View className="w-[160px]">
			<Stepper {...props} />
		</View>
	</View>
);
/** Labelled numbers side by side. */
export const NumberPair = ({ children }: { children: ReactNode }) => <View className="flex-row gap-3">{children}</View>;
export const NumberField = ({ title, ...props }: StepperProps & { title: string }) => (
	<View className="min-w-0 flex-1 gap-1.5">
		<Text variant="small" soft>
			{title}
		</Text>
		<Stepper {...props} />
	</View>
);

export const TextField = ({
	label,
	placeholder,
	value,
	onChange,
}: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (t: string) => void;
}) => (
	<Input
		aria-label={label}
		placeholder={placeholder}
		value={value}
		onChangeText={onChange}
		maxLength={40}
		className="h-10 flex-1"
	/>
);
