import { StatusBar } from "expo-status-bar";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { danger, font, height, neutral, radius, scrim, space, type Tone, type TypeName, type } from "./theme";

const ToneContext = createContext<Tone>(neutral);
export const useTone = () => useContext(ToneContext);
export const ToneProvider = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
	<ToneContext.Provider value={tone}>{children}</ToneContext.Provider>
);

// Text and spacing

type TProps = {
	children: ReactNode;
	as?: TypeName;
	soft?: boolean;
	center?: boolean;
	lines?: number;
	color?: string;
	underline?: boolean;
};
export function T({ children, as = "body", soft, center, lines, color, underline }: TProps) {
	const tone = useTone();
	const fixed = as === "display" || as === "timer" || as === "title" || as === "figure";
	return (
		<Text
			role={as === "heading" || as === "title" || as === "display" ? "heading" : undefined}
			numberOfLines={lines}
			maxFontSizeMultiplier={fixed ? 1.1 : 1.3}
			style={[
				type[as],
				{ color: color ?? (soft ? tone.soft : tone.ink), textAlign: center ? "center" : "left" },
				fixed && { fontVariant: ["tabular-nums"] },
				underline && { textDecorationLine: "underline" },
			]}
		>
			{children}
		</Text>
	);
}

type Gap = keyof typeof space;
export const Stack = ({ children, gap = "s" }: { children: ReactNode; gap?: Gap }) => (
	<View style={{ gap: space[gap] }}>{children}</View>
);
export const Row = ({ children, gap = "s", wrap }: { children: ReactNode; gap?: Gap; wrap?: boolean }) => (
	<View
		style={{
			flexDirection: "row",
			alignItems: "center",
			justifyContent: "space-between",
			gap: space[gap],
			flexWrap: wrap ? "wrap" : "nowrap",
		}}
	>
		{children}
	</View>
);
export const Fill = ({ children }: { children?: ReactNode }) => (
	<View style={{ flex: 1, minWidth: 0 }}>{children}</View>
);
export const Section = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => {
	const tone = useTone();
	return (
		<View style={{ gap: space.m, borderTopWidth: 1, borderColor: tone.line, paddingTop: space.m }}>
			<View>
				<T as="heading">{title}</T>
				{note ? <T soft>{note}</T> : null}
			</View>
			{children}
		</View>
	);
};

// Buttons: one shape, two heights

type ButtonProps = {
	label: string;
	onPress: () => void;
	/** What a screen reader says, when the label alone isn't enough. */
	hint?: string;
	kind?: "action" | "control" | "selected" | "danger";
	/** Hug the label instead of filling the row. */
	hug?: boolean;
};
export function Button({ label, onPress, hint, kind = "control", hug }: ButtonProps) {
	const tone = useTone();
	const solid = kind === "action" || kind === "selected";
	return (
		<Pressable
			role="button"
			aria-label={hint ?? label}
			aria-pressed={kind === "selected" ? true : undefined}
			onPress={onPress}
			style={({ pressed }) => ({
				minHeight: kind === "action" ? height.action : height.control,
				borderRadius: radius.control,
				paddingHorizontal: hug ? space.m : space.s,
				flexGrow: hug ? 0 : 1,
				flexBasis: hug ? "auto" : 0,
				minWidth: hug ? height.control : 0,
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: solid ? tone.accent : tone.control,
				transform: [{ scale: pressed ? 0.975 : 1 }],
				opacity: pressed ? 0.85 : 1,
			})}
		>
			<T
				as={kind === "action" ? "action" : "strong"}
				center
				lines={2}
				color={solid ? tone.onAccent : kind === "danger" ? danger : tone.ink}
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

// Numbers

const parse = (t: string) => {
	const n = Number(t.replace(",", "."));
	return t.trim() !== "" && Number.isFinite(n) && n >= 0 && n < 10_000 ? n : null;
};
function StepButton({ sign, label, onPress }: { sign: "−" | "+"; label: string; onPress: () => void }) {
	const tone = useTone();
	return (
		<Pressable
			role="button"
			aria-label={label}
			onPress={onPress}
			hitSlop={6}
			style={({ pressed }) => ({
				width: height.control,
				height: height.control,
				borderRadius: radius.control,
				backgroundColor: tone.control,
				alignItems: "center",
				justifyContent: "center",
				transform: [{ scale: pressed ? 0.93 : 1 }],
			})}
		>
			<View style={{ width: 18, height: 2.5, borderRadius: 2, backgroundColor: tone.ink }} />
			{sign === "+" ? (
				<View style={{ position: "absolute", width: 2.5, height: 18, borderRadius: 2, backgroundColor: tone.ink }} />
			) : null}
		</Pressable>
	);
}
type StepperProps = {
	value: number;
	onChange: (n: number) => void;
	label: string;
	step: number;
	whole?: boolean;
	unit?: string;
	min?: number;
	size?: "row" | "large" | "hero";
};
/** A number you can nudge, or tap to type. Every change is kept at once. */
export function Stepper({ value, onChange, label, step, whole, unit, min = 0, size = "row" }: StepperProps) {
	const tone = useTone();
	const tall = useWindowDimensions().height >= 700;
	const [draft, setDraft] = useState<string | null>(null);
	const nudge = (by: number) => {
		setDraft(null);
		onChange(Math.max(min, Number((value + by).toFixed(2))));
	};
	const text = draft ?? String(value);
	const base = size === "hero" ? (tall ? 108 : 84) : size === "large" ? 44 : 24;
	const px = text.length > 4 ? base * 0.62 : text.length > 3 ? base * 0.78 : base;
	const figure = { fontFamily: font.number, fontSize: px, letterSpacing: -px * 0.02 };
	return (
		<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
			<StepButton sign="−" label={`Less ${label}`} onPress={() => nudge(-step)} />
			<View
				style={{
					// In a row the label needs the space, so only the big ones stretch.
					flexGrow: size === "row" ? 0 : 1,
					width: size === "row" ? 104 : undefined,
					height: base * 1.16,
					flexDirection: "row",
					alignItems: "baseline",
					justifyContent: "center",
					gap: space.xs,
				}}
			>
				{/* Android can't line a unit up with an input's baseline. So text shows the number,
				    and an invisible input on top takes the typing. */}
				<View>
					<Text
						aria-hidden
						maxFontSizeMultiplier={1}
						style={[figure, { lineHeight: base * 1.16, minWidth: 24, textAlign: "center", color: tone.ink }]}
					>
						{text || " "}
					</Text>
					<TextInput
						aria-label={label}
						inputMode={whole ? "numeric" : "decimal"}
						selectTextOnFocus
						maxFontSizeMultiplier={1}
						value={text}
						onChangeText={(t) => {
							setDraft(t);
							const n = parse(t);
							if (n !== null && n >= min) onChange(whole ? Math.round(n) : n);
						}}
						onBlur={() => setDraft(null)}
						cursorColor={tone.ink}
						selectionColor={`${tone.accent.slice(0, 7)}40`}
						style={[
							figure,
							{
								position: "absolute",
								top: 0,
								bottom: 0,
								left: -space.s,
								right: -space.s,
								padding: 0,
								textAlign: "center",
								color: "transparent",
							},
						]}
					/>
				</View>
				{unit ? (
					<T as={size === "row" ? "body" : "heading"} soft>
						{unit}
					</T>
				) : null}
			</View>
			<StepButton sign="+" label={`More ${label}`} onPress={() => nudge(step)} />
		</View>
	);
}
/** A labelled number on one line. */
export const NumberRow = ({ title, ...props }: Omit<StepperProps, "size"> & { title: string }) => (
	<Row>
		<Fill>
			<T>{title}</T>
		</Fill>
		<Stepper {...props} />
	</Row>
);

export function TextField({
	label,
	placeholder,
	value,
	onChange,
}: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (t: string) => void;
}) {
	const tone = useTone();
	return (
		<TextInput
			aria-label={label}
			placeholder={placeholder}
			placeholderTextColor={tone.soft}
			value={value}
			onChangeText={onChange}
			maxLength={40}
			style={[
				type.body,
				{
					flex: 1,
					minWidth: 0,
					height: height.control,
					borderRadius: radius.control,
					borderWidth: 1.5,
					borderColor: tone.track,
					paddingHorizontal: space.m,
					color: tone.ink,
				},
			]}
		/>
	);
}

// Page structure

export interface Action {
	label: string;
	hint?: string;
	onPress: () => void;
}
/** The bottom of every screen: one main action, then up to three others, all equal. */
export function ActionBar({ main, others = [] }: { main?: Action; others?: Action[] }) {
	return (
		<View style={{ gap: space.s, paddingTop: space.s }}>
			{main ? <WideButton kind="action" {...main} /> : null}
			{others.length ? (
				<View style={{ flexDirection: "row", gap: space.s }}>
					{others.map((x) => (
						<Button key={x.label} {...x} />
					))}
				</View>
			) : null}
		</View>
	);
}
/** Every screen: content that scrolls, and actions that stay under your thumb. */
export function Screen({
	title,
	top,
	behind,
	spread,
	main,
	others,
	children,
}: {
	title?: string;
	top?: ReactNode;
	behind?: ReactNode;
	/** Space content out to fill the height. */
	spread?: boolean;
	main?: Action;
	others?: Action[];
	children: ReactNode;
}) {
	const tone = useTone();
	const inset = useSafeAreaInsets();
	return (
		<View style={{ flex: 1, backgroundColor: tone.page, overflow: "hidden" }}>
			<StatusBar style={tone.statusBar} />
			{behind}
			<View
				style={{
					flex: 1,
					paddingTop: inset.top + space.s,
					paddingBottom: inset.bottom + space.m,
					paddingHorizontal: space.m,
				}}
			>
				{top ? <View style={{ paddingBottom: space.s }}>{top}</View> : null}
				<ScrollView
					keyboardShouldPersistTaps="handled"
					showsVerticalScrollIndicator={false}
					style={{ flex: 1, marginHorizontal: -space.m }}
					contentContainerStyle={{
						flexGrow: 1,
						gap: spread ? space.s : space.l,
						justifyContent: spread ? "space-evenly" : "flex-start",
						paddingHorizontal: space.m,
						paddingVertical: spread ? space.xs : space.m,
					}}
				>
					{title ? <T as="title">{title}</T> : null}
					{children}
				</ScrollView>
				<ActionBar main={main} others={others} />
			</View>
		</View>
	);
}

export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
	const inset = useSafeAreaInsets();
	return (
		<ToneProvider tone={neutral}>
			<Modal transparent animationType="fade" onRequestClose={onClose}>
				<View style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" }}>
					<Pressable
						aria-label="Close"
						onPress={onClose}
						style={{ flex: 1, backgroundColor: scrim, marginBottom: -radius.sheet }}
					/>
					<View
						style={{
							backgroundColor: neutral.page,
							borderTopLeftRadius: radius.sheet,
							borderTopRightRadius: radius.sheet,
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
		</ToneProvider>
	);
};

export const Notice = ({ children }: { children: ReactNode }) => {
	const tone = useTone();
	return (
		<View role="status" style={{ backgroundColor: tone.control, borderRadius: radius.control, padding: space.m }}>
			<T as="strong">{children}</T>
		</View>
	);
};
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
			borderRadius: radius.control,
			backgroundColor: danger,
		}}
	>
		<T as="strong" color={neutral.page}>
			{children}
		</T>
	</Pressable>
);
/** A line of text you can press. */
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
		style={{ minHeight: 44, justifyContent: "center" }}
	>
		{children}
	</Pressable>
);
/** The rest countdown. */
export const Timer = ({ children }: { children: string }) => (
	<View role="timer">
		<T as="timer">{children}</T>
	</View>
);
