import { StatusBar } from "expo-status-bar";
import { ChevronRight, type LucideIcon, Minus, Plus } from "lucide-react-native";
import {
	Children,
	type ComponentRef,
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import { Keyboard, Pressable, ScrollView, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Badge } from "@/components/ui/badge";
import { Button as UiButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { heat, onHeat } from "./theme";

// Text and spacing

const TEXT = {
	hero: "text-[92px] leading-[96px] tracking-[-5px] pr-2 font-semibold",
	heroLong: "text-[64px] leading-[96px] tracking-[-3px] pr-1.5 font-semibold",
	heroShort: "text-[56px] leading-[60px] tracking-[-2.5px] pr-1.5 font-semibold",
	title: "text-[30px] leading-[36px] tracking-[-0.9px] font-semibold",
	load: "text-[26px] leading-[32px] tracking-[-0.7px] font-semibold",
	heading: "text-[17px] leading-[24px] tracking-[-0.2px] font-semibold",
	strong: "text-[15px] leading-[22px] font-medium",
	body: "text-[15px] leading-[22px]",
	small: "text-[13px] leading-[18px]",
};
export type TextKind = keyof typeof TEXT;
type TProps = {
	children: ReactNode;
	as?: TextKind;
	soft?: boolean;
	center?: boolean;
	lines?: number;
	/** Looks like a heading, but isn't one to a screen reader. */
	plain?: boolean;
	className?: string;
};
export const T = ({ children, as = "body", soft, center, lines, plain, className }: TProps) => (
	<Text
		role={!plain && (as === "heading" || as === "title") ? "heading" : undefined}
		numberOfLines={lines}
		maxFontSizeMultiplier={as.startsWith("hero") || as === "title" || as === "load" ? 1 : 1.3}
		className={cn(TEXT[as], "tabular-nums", soft && "text-muted-foreground", center && "text-center", className)}
	>
		{children}
	</Text>
);

const GAP = { xs: "gap-1", s: "gap-2", m: "gap-4", l: "gap-6" };
type Gap = keyof typeof GAP;
export const Stack = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View className={GAP[gap]}>{children}</View>
);
export const Row = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View className={cn("flex-row items-center justify-between", GAP[gap])}>{children}</View>
);
export const Fill = ({ children }: { children?: ReactNode }) => <View className="min-w-0 flex-1">{children}</View>;

// Cards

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
/** Rows with a line between them. */
export const List = ({ children }: { children: ReactNode }) => (
	<View>
		{Children.toArray(children).map((x, i) => (
			<View key={i}>
				{i ? <Separator /> : null}
				{x}
			</View>
		))}
	</View>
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

// Buttons

type ButtonProps = {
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
		<UiButton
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
		</UiButton>
	);
}
/** A full-width button on its own line. */
export const WideButton = (props: ButtonProps) => (
	<View className="flex-row">
		<Button {...props} />
	</View>
);
export const IconButton = ({ icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) => (
	<UiButton variant="ghost" size="icon" aria-label={label} onPress={onPress}>
		<Icon as={icon} className="text-muted-foreground size-[22px]" />
	</UiButton>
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

// Numbers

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
			<T as="strong">{title}</T>
			{note ? (
				<T as="small" soft>
					{note}
				</T>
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
		<T as="small" soft>
			{title}
		</T>
		<Stepper {...props} />
	</View>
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

// Choices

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

// Page structure

export type Action = Omit<ButtonProps, "kind" | "hug">;
export interface Tool {
	icon: LucideIcon;
	label: string;
	onPress: () => void;
}
/** Every screen: a header, content that scrolls, then one main action with any others below it. */
/** A strip across the top of every screen, for something you must not miss. The whole strip is the button. */
export const Strip = createContext<{ text: string; label: string; onPress: () => void } | null>(null);
function StripBar() {
	const strip = useContext(Strip);
	if (!strip) return null;
	return (
		<Pressable
			role="button"
			aria-label={strip.label}
			onPress={strip.onPress}
			className="bg-primary active:bg-primary/80 min-h-12 flex-row items-center justify-between px-4"
		>
			<Text className="text-primary-foreground text-[15px] font-semibold">{strip.text}</Text>
			<Text className="text-primary-foreground text-[15px] underline">{strip.label}</Text>
		</Pressable>
	);
}
export function Screen({
	title,
	note,
	back,
	tools = [],
	top,
	main,
	others = [],
	children,
}: {
	title: string;
	note?: string;
	back?: Tool;
	tools?: Tool[];
	top?: ReactNode;
	main?: Action;
	others?: Action[];
	children?: ReactNode;
}) {
	const inset = useSafeAreaInsets();
	return (
		<View className="bg-background flex-1" style={{ paddingTop: inset.top, paddingBottom: inset.bottom }}>
			<StatusBar style="light" />
			<StripBar />
			<View className={cn("flex-row items-center gap-1 pt-3 pr-2 pb-3", back ? "pl-1" : "pl-4")}>
				{back ? <IconButton {...back} /> : null}
				<View className="min-w-0 flex-1">
					<T as={back ? "heading" : "title"} lines={2}>
						{title}
					</T>
					{note ? (
						<T as={back ? "small" : "body"} soft>
							{note}
						</T>
					) : null}
				</View>
				{tools.map((x) => (
					<IconButton key={x.label} {...x} />
				))}
			</View>
			{top}
			<ScrollView
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				className="flex-1"
				contentContainerStyle={{ flexGrow: 1, gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 }}
			>
				{children}
			</ScrollView>
			{main || others.length ? (
				<View className="border-border bg-background gap-2 border-t px-4 pt-3 pb-4">
					{main ? <WideButton kind="action" {...main} /> : null}
					{others.length ? (
						<View className="flex-row gap-2">
							{others.map((x) => (
								<Button key={x.label} {...x} />
							))}
						</View>
					) : null}
				</View>
			) : null}
		</View>
	);
}
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
	// The web dialog shrinks to fit its content, so it needs a real width.
	const width = Math.min(useWindowDimensions().width - 32, 420);
	return (
		<Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
			<DialogContent className="gap-4 rounded-xl p-5" style={{ width }}>
				<DialogHeader>
					<DialogTitle className="text-left">{title}</DialogTitle>
				</DialogHeader>
				{children}
			</DialogContent>
		</Dialog>
	);
}
export const Notice = ({ children }: { children: ReactNode }) => (
	<View role="status">
		<Card className="bg-secondary p-4">
			<T>{children}</T>
		</Card>
	</View>
);
export const ErrorBanner = ({ children, onPress }: { children: ReactNode; onPress: () => void }) => (
	<Pressable role="alert" onPress={onPress} className="bg-destructive absolute top-12 right-4 left-4 rounded-lg p-4">
		<T as="strong" className="text-primary-foreground">
			{children}
		</T>
	</Pressable>
);
