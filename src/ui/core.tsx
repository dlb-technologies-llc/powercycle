import { StatusBar } from "expo-status-bar";
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from "react";
import { Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { color, heat, height, onHeat, radius, space, type TypeName, type } from "./theme";

// Text and spacing

type TProps = {
	children: ReactNode;
	as?: TypeName;
	soft?: boolean;
	center?: boolean;
	lines?: number;
	tint?: string /** Looks like a heading, but isn't one to a screen reader. */;
	plain?: boolean;
};
export const T = ({ children, as = "body", soft, center, lines, tint, plain }: TProps) => (
	<Text
		role={plain ? undefined : as === "heading" || as === "title" ? "heading" : undefined}
		numberOfLines={lines}
		maxFontSizeMultiplier={type[as].fontSize > 24 || as === "figure" ? 1 : 1.3}
		style={[
			type[as],
			{
				color: tint ?? (soft ? color.soft : color.ink),
				textAlign: center ? "center" : "left",
				fontVariant: ["tabular-nums"],
			},
		]}
	>
		{children}
	</Text>
);

type Gap = keyof typeof space;
export const Stack = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View style={{ gap: space[gap] }}>{children}</View>
);
export const Row = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[gap] }}>
		{children}
	</View>
);
export const Fill = ({ children }: { children?: ReactNode }) => (
	<View style={{ flex: 1, minWidth: 0 }}>{children}</View>
);
export const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
	<View style={{ gap: space.s }}>
		<T as="heading">{title}</T>
		{note ? <T soft>{note}</T> : null}
		{children}
	</View>
);

// Buttons: one shape, two heights

type ButtonProps = {
	label: string;
	onPress: () => void;
	/** What a screen reader says, when the label alone isn't enough. */
	hint?: string;
	/** Colors the button by how heavy the set is, as a share of max. */
	pct?: number;
	kind?: "action" | "control" | "selected" | "danger";
	/** Hug the label instead of filling the row. */
	hug?: boolean;
};
export function Button({ label, onPress, hint, kind = "control", hug, pct }: ButtonProps) {
	const paper = pct === undefined ? color.ink : heat(pct);
	const print = pct === undefined ? color.page : onHeat(pct);
	const solid = kind === "action" || kind === "selected";
	return (
		<Pressable
			role="button"
			aria-label={hint ?? label}
			aria-pressed={kind === "selected" ? true : undefined}
			onPress={onPress}
			style={({ pressed }) => ({
				minHeight: kind === "action" ? height.action : height.control,
				borderRadius: radius,
				paddingHorizontal: hug ? space.m : space.s,
				flexGrow: hug ? 0 : 1,
				flexBasis: hug ? "auto" : 0,
				minWidth: 0,
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: solid ? paper : color.fill,
				opacity: pressed ? 0.7 : 1,
			})}
		>
			<T
				as={kind === "action" ? "heading" : "strong"}
				center
				lines={2}
				tint={solid ? print : kind === "danger" ? color.danger : color.ink}
			>
				{label}
			</T>
		</Pressable>
	);
}
/** A full-width button on its own line. */
export const WideButton = (props: ButtonProps) => (
	<View style={{ flexDirection: "row" }}>
		<Button {...props} />
	</View>
);
/** Destructive buttons ask once, in place. */
export function Confirm({ label, sure, onPress }: { label: string; sure: string; onPress: () => void }) {
	const [asked, setAsked] = useState(false);
	useEffect(() => {
		if (!asked) return;
		const t = setTimeout(() => setAsked(false), 4000);
		return () => clearTimeout(t);
	}, [asked]);
	return <WideButton kind="danger" label={asked ? sure : label} onPress={() => (asked ? onPress() : setAsked(true))} />;
}
/** Text you can press. */
export const TextLink = ({
	children,
	label,
	onPress,
	expanded,
}: {
	children: ReactNode;
	label?: string;
	onPress: () => void;
	expanded?: boolean;
}) => (
	<Pressable
		role="button"
		aria-label={label}
		aria-expanded={expanded}
		onPress={onPress}
		style={{ minHeight: height.row, justifyContent: "center" }}
	>
		{children}
	</Pressable>
);

// Numbers

const parse = (t: string) => {
	const n = Number(t.replace(",", "."));
	return t.trim() !== "" && Number.isFinite(n) && n >= 0 && n < 10_000 ? n : null;
};
const Nudge = ({ plus, label, onPress }: { plus?: boolean; label: string; onPress: () => void }) => (
	<Pressable
		role="button"
		aria-label={label}
		onPress={onPress}
		style={({ pressed }) => ({
			width: 44,
			height: "100%",
			alignItems: "center",
			justifyContent: "center",
			backgroundColor: pressed ? color.track : "transparent",
		})}
	>
		<View style={{ width: 14, height: 2, backgroundColor: color.ink }} />
		{plus ? <View style={{ position: "absolute", width: 2, height: 14, backgroundColor: color.ink }} /> : null}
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
			style={{
				flexDirection: "row",
				height: height.control,
				borderRadius: radius,
				borderWidth: 2,
				borderColor: draft === null ? color.raised : color.now,
				backgroundColor: color.raised,
				overflow: "hidden",
			}}
		>
			<Nudge label={`Less ${label}`} onPress={() => nudge(-step)} />
			<TextInput
				ref={input}
				aria-label={label}
				inputMode={whole ? "numeric" : "decimal"}
				maxFontSizeMultiplier={1.1}
				placeholder={String(value)}
				placeholderTextColor={color.soft}
				value={draft ?? String(value)}
				onFocus={() => setDraft("")}
				onBlur={() => setDraft(null)}
				onChangeText={(t) => {
					setDraft(t);
					const n = parse(t);
					if (n !== null && n >= min) onChange(whole ? Math.round(n) : n);
				}}
				style={[
					type.figure,
					{ fontSize: 19 },
					{
						lineHeight: undefined,
						flex: 1,
						minWidth: 52,
						padding: 0,
						textAlign: "center",
						textAlignVertical: "center",
						color: color.ink,
						fontVariant: ["tabular-nums"],
					},
				]}
			/>
			<Nudge plus label={`More ${label}`} onPress={() => nudge(step)} />
		</View>
	);
}
/** A labelled number on one line. */
export const NumberRow = ({ title, note, ...props }: StepperProps & { title: string; note?: string }) => (
	<View
		style={{
			flexDirection: "row",
			alignItems: "center",
			gap: space.m,
			minHeight: 64,
			borderTopWidth: 1,
			borderColor: color.line,
			paddingVertical: space.s,
		}}
	>
		<View style={{ flex: 1, minWidth: 0 }}>
			<T as="strong">{title}</T>
			{note ? (
				<T as="small" soft>
					{note}
				</T>
			) : null}
		</View>
		<View style={{ width: 160 }}>
			<Stepper {...props} />
		</View>
	</View>
);
/** Two labelled numbers side by side. */
export const NumberPair = ({ children }: { children: ReactNode }) => (
	<View style={{ flexDirection: "row", gap: space.s }}>{children}</View>
);
export const NumberField = ({ title, ...props }: StepperProps & { title: string }) => (
	<View style={{ flex: 1, minWidth: 0, gap: space.xs }}>
		<T as="small" soft>
			{title}
		</T>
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
	<TextInput
		aria-label={label}
		placeholder={placeholder}
		placeholderTextColor={color.soft}
		value={value}
		onChangeText={onChange}
		maxLength={40}
		style={[
			type.body,
			{
				lineHeight: undefined,
				flex: 1,
				minWidth: 0,
				height: height.control,
				borderRadius: radius,
				borderWidth: 1,
				borderColor: color.track,
				paddingHorizontal: space.m,
				color: color.ink,
			},
		]}
	/>
);

// Choices

/** One thing you can pick. `many` means you can have several on at once. */
export const Chip = ({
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
		style={({ pressed }) => ({
			minHeight: height.control + 12,
			justifyContent: "center",
			paddingHorizontal: space.m,
			borderRadius: radius,
			backgroundColor: on ? color.ink : color.fill,
			opacity: pressed ? 0.7 : 1,
		})}
	>
		<T as="strong" tint={on ? color.page : color.ink}>
			{label}
		</T>
		{detail ? (
			<T as="small" tint={on ? color.raised : color.soft}>
				{detail}
			</T>
		) : null}
	</Pressable>
);
export const Chips = ({ children }: { children: ReactNode }) => (
	<View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s }}>{children}</View>
);
/** A raised block for the thing you can change right now. */
export const Panel = ({ children }: { children: ReactNode }) => (
	<View style={{ backgroundColor: color.fill, borderRadius: radius + 6, padding: space.m, gap: 12 }}>{children}</View>
);

// Page structure

export interface Action {
	label: string;
	hint?: string;
	pct?: number;
	onPress: () => void;
}
/** Every screen: content that scrolls, then one main action and up to three others in the same place. */
export function Screen({
	title,
	note,
	top,
	foot,
	main,
	others = [],
	children,
}: {
	title?: string;
	note?: string;
	top?: ReactNode;
	foot?: ReactNode;
	main?: Action;
	others?: Action[];
	children?: ReactNode;
}) {
	const inset = useSafeAreaInsets();
	return (
		<View
			style={{ flex: 1, backgroundColor: color.page, paddingTop: inset.top, paddingBottom: inset.bottom + space.m }}
		>
			<StatusBar style="light" />
			{top}
			<ScrollView
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				style={{ flex: 1 }}
				contentContainerStyle={{
					flexGrow: 1,
					gap: space.xl,
					paddingHorizontal: space.m,
					paddingTop: space.l,
					paddingBottom: space.l,
				}}
			>
				{title ? (
					<View style={{ gap: space.xs }}>
						<T as="title">{title}</T>
						{note ? <T soft>{note}</T> : null}
					</View>
				) : null}
				{children}
			</ScrollView>
			<View style={{ gap: space.s, paddingHorizontal: space.m, paddingTop: 12 }}>
				{foot}
				{main ? <WideButton kind="action" {...main} /> : null}
				{others.length ? (
					<View style={{ flexDirection: "row", gap: space.s }}>
						{others.map((x) => (
							<Button key={x.label} {...x} />
						))}
					</View>
				) : null}
			</View>
		</View>
	);
}
export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
	const inset = useSafeAreaInsets();
	return (
		<Modal transparent animationType="fade" onRequestClose={onClose}>
			<View style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" }}>
				<Pressable aria-label="Close" onPress={onClose} style={{ flex: 1, backgroundColor: color.scrim }} />
				<View
					style={{
						backgroundColor: color.fill,
						borderTopLeftRadius: 24,
						borderTopRightRadius: 24,
						padding: space.l,
						paddingBottom: inset.bottom + space.l,
						gap: space.m,
					}}
				>
					<T as="heading">{title}</T>
					{children}
				</View>
			</View>
		</Modal>
	);
};
export const Notice = ({ children }: { children: ReactNode }) => (
	<View role="status" style={{ backgroundColor: color.raised, borderRadius: radius, padding: space.m }}>
		<T>{children}</T>
	</View>
);
export const ErrorBanner = ({ children, onPress }: { children: ReactNode; onPress: () => void }) => (
	<Pressable
		role="alert"
		onPress={onPress}
		style={{
			position: "absolute",
			left: space.m,
			right: space.m,
			top: space.xl,
			padding: space.m,
			borderRadius: radius,
			backgroundColor: color.danger,
		}}
	>
		<T as="strong" tint={color.page}>
			{children}
		</T>
	</Pressable>
);
