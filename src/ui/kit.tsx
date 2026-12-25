import { type ReactNode, useEffect, useState } from "react";
import {
	Modal,
	Pressable,
	type StyleProp,
	StyleSheet,
	Text,
	TextInput,
	type TextStyle,
	View,
	type ViewStyle,
} from "react-native";
import { plateChange, platesFor } from "../engine/maths";
import type { Settings, Unit } from "../engine/types";

export const C = {
	ink: "#000000",
	soft: "#55524a",
	line: "#dedbd1",
	key: "#efeee9",
	paper: "#ffffff",
	yellow: "#ffcf00",
	blue: "#1457c8",
	red: "#d3261d",
	green: "#1b8443",
};
export const F = { body: "Archivo_500Medium", bold: "Archivo_700Bold", black: "ArchivoBlack_400Regular" };

type TxProps = {
	children: ReactNode;
	size?: number;
	bold?: boolean;
	soft?: boolean;
	style?: StyleProp<TextStyle>;
	lines?: number;
	heading?: boolean;
};
export const Tx = ({ children, size = 16, bold, soft, style, lines, heading }: TxProps) => (
	<Text
		role={heading ? "heading" : undefined}
		numberOfLines={lines}
		maxFontSizeMultiplier={1.3}
		style={[
			{ fontFamily: bold ? F.bold : F.body, fontSize: size, lineHeight: size * 1.35, color: soft ? C.soft : C.ink },
			style,
		]}
	>
		{children}
	</Text>
);
export const Big = ({ children, size, style }: { children: ReactNode; size: number; style?: StyleProp<TextStyle> }) => (
	<Text
		maxFontSizeMultiplier={1}
		style={[
			{
				fontFamily: F.black,
				fontSize: size,
				lineHeight: size * 1.08,
				letterSpacing: -size * 0.035,
				color: C.ink,
				fontVariant: ["tabular-nums"],
			},
			style,
		]}
	>
		{children}
	</Text>
);

type BtnProps = {
	label: string;
	onPress: () => void;
	go?: boolean;
	plain?: boolean;
	danger?: boolean;
	hint?: string;
	style?: StyleProp<ViewStyle>;
	size?: number;
	on?: boolean;
};
export const Btn = ({ label, onPress, go, plain, danger, hint, style, size, on }: BtnProps) => (
	<Pressable
		role="button"
		aria-label={hint ?? label}
		aria-pressed={on}
		onPress={onPress}
		style={({ pressed }) => [
			s.btn,
			go && s.go,
			plain && s.plain,
			on && { backgroundColor: C.ink },
			pressed && { opacity: 0.6 },
			style,
		]}
	>
		<Text
			maxFontSizeMultiplier={1.2}
			numberOfLines={2}
			style={{
				fontFamily: go ? F.black : F.bold,
				fontSize: size ?? (go ? 24 : 16),
				color: go || on ? C.paper : danger ? C.red : C.ink,
				textAlign: "center",
			}}
		>
			{label}
		</Text>
	</Pressable>
);

const parse = (t: string) => {
	const n = Number(t.replace(",", "."));
	return t.trim() !== "" && Number.isFinite(n) && n >= 0 && n < 10_000 ? n : null;
};
type NumProps = {
	value: number;
	onChange: (n: number) => void;
	label: string;
	step: number;
	whole?: boolean;
	big?: number;
	unit?: string;
	min?: number;
	tint?: string;
};
/** A number you can nudge with − and +, or tap to type. Every change is kept at once. */
export function Num({ value, onChange, label, step, whole, big, unit, min = 0, tint = C.key }: NumProps) {
	const [draft, setDraft] = useState<string | null>(null);
	const nudge = (by: number) => {
		setDraft(null);
		onChange(Math.max(min, Number((value + by).toFixed(2))));
	};
	const text = draft ?? String(value);
	const size = big ? (text.length > 4 ? big * 0.68 : text.length > 3 ? big * 0.8 : big) : 20;
	const keyStyle = { backgroundColor: tint, width: 56, height: big && big > 60 ? 64 : 52, paddingHorizontal: 0 };
	return (
		<View style={s.num}>
			<Btn label="−" hint={`Less ${label}`} size={26} onPress={() => nudge(-step)} style={keyStyle} />
			<View style={s.numMid}>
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
					style={{
						fontFamily: big ? F.black : F.bold,
						fontSize: size,
						letterSpacing: big ? -size * 0.035 : 0,
						minWidth: 48,
						width: Math.max(48, text.length * size * 0.7 + 8),
						textAlign: "center",
						padding: 0,
						height: (big ?? 20) * 1.2 + 8,
						color: C.ink,
					}}
				/>
				{unit ? (
					<Tx bold size={big ? 18 : 16}>
						{unit}
					</Tx>
				) : null}
			</View>
			<Btn label="+" hint={`More ${label}`} size={26} onPress={() => nudge(step)} style={keyStyle} />
		</View>
	);
}

type Look = { bg: string; fg: string; h: number; w: number };
const LOOK: Record<Unit, Record<number, Look>> = {
	lb: {
		45: { bg: C.blue, fg: "#fff", h: 1, w: 29 },
		35: { bg: C.yellow, fg: "#000", h: 0.87, w: 26 },
		25: { bg: C.green, fg: "#fff", h: 0.74, w: 24 },
		10: { bg: "#fff", fg: "#000", h: 0.57, w: 23 },
		5: { bg: C.red, fg: "#fff", h: 0.44, w: 20 },
		2.5: { bg: C.soft, fg: "#fff", h: 0.35, w: 26 },
	},
	kg: {
		25: { bg: C.red, fg: "#fff", h: 1, w: 29 },
		20: { bg: C.blue, fg: "#fff", h: 1, w: 27 },
		15: { bg: C.yellow, fg: "#000", h: 0.87, w: 25 },
		10: { bg: C.green, fg: "#fff", h: 0.7, w: 24 },
		5: { bg: "#fff", fg: "#000", h: 0.52, w: 20 },
		2.5: { bg: C.soft, fg: "#fff", h: 0.42, w: 26 },
		1.25: { bg: "#8f8d87", fg: "#000", h: 0.35, w: 30 },
	},
};
/** One end of the bar, as you'd see it loading up. */
export function Bar({ weight, settings, height = 116 }: { weight: number; settings: Settings; height?: number }) {
	const { side, belowBar } = platesFor(weight, settings);
	return (
		<View
			aria-label={side.length ? `Plates per side: ${side.join(", ")}` : belowBar ? "Lighter than the bar" : "Empty bar"}
			style={{ height, flexDirection: "row", alignItems: "center", overflow: "hidden" }}
		>
			<View style={{ position: "absolute", left: 0, right: 0, height: 12, backgroundColor: "#8f8d87" }} />
			<View style={{ width: 12, height: 38, marginLeft: 40, borderRadius: 3, backgroundColor: C.soft }} />
			{side.map((p, i) => {
				const look = LOOK[settings.unit][p] ?? { bg: C.soft, fg: "#fff", h: 0.5, w: 26 };
				return (
					<View
						key={i}
						style={{
							height: height * look.h,
							width: look.w,
							marginLeft: 3,
							borderRadius: 5,
							backgroundColor: look.bg,
							borderWidth: look.bg === "#fff" || look.bg === C.yellow ? 2 : 0,
							alignItems: "center",
							justifyContent: "center",
						}}
					>
						<Text maxFontSizeMultiplier={1} style={{ fontFamily: F.bold, fontSize: p % 1 ? 11 : 13, color: look.fg }}>
							{p}
						</Text>
					</View>
				);
			})}
		</View>
	);
}
export function plateText(weight: number, settings: Settings, loaded: number | null): string {
	const { side, short, belowBar } = platesFor(weight, settings);
	if (belowBar) return `Lighter than your ${settings.bar} ${settings.unit} bar`;
	if (short) return `Your plates can't make this. You'd be ${short} ${settings.unit} light`;
	if (loaded === null) return side.length ? `${side.join(" + ")} per side` : "Empty bar";
	const { off, on } = plateChange(platesFor(loaded, settings).side, side);
	if (!off.length && !on.length) return "Same plates";
	const parts = [off.length ? `take off ${off.join(", ")}` : "", on.length ? `add ${on.join(", ")}` : ""]
		.filter(Boolean)
		.join(", ");
	return `${parts[0]?.toUpperCase()}${parts.slice(1)} per side`;
}

export const Pips = ({ sets, currentId }: { sets: { id: string; status: string }[]; currentId?: string }) => (
	<View style={{ flexDirection: "row", gap: 4 }}>
		{sets.map((x) => (
			<View
				key={x.id}
				style={[
					{ flex: 1, height: 7, borderRadius: 4, backgroundColor: "#cfcbbf" },
					x.status === "done" && { backgroundColor: C.ink },
					x.status === "skipped" && {
						backgroundColor: "transparent",
						borderWidth: 1.5,
						borderColor: "#8b877b",
						borderStyle: "dashed",
					},
					x.id === currentId && { backgroundColor: C.blue },
				]}
			/>
		))}
	</View>
);

export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
	<Modal transparent animationType="fade" onRequestClose={onClose}>
		<Pressable aria-label="Close" onPress={onClose} style={{ flex: 1, backgroundColor: "#0009" }} />
		<View style={{ backgroundColor: C.paper, padding: 20, paddingBottom: 32, gap: 10 }}>
			<Tx bold size={20} heading>
				{title}
			</Tx>
			{children}
		</View>
	</Modal>
);

/** Destructive buttons ask once, in place. */
export function Confirm({ label, sure, onPress }: { label: string; sure: string; onPress: () => void }) {
	const [asked, setAsked] = useState(false);
	useEffect(() => {
		if (!asked) return;
		const t = setTimeout(() => setAsked(false), 4000);
		return () => clearTimeout(t);
	}, [asked]);
	return <Btn danger label={asked ? sure : label} onPress={() => (asked ? onPress() : setAsked(true))} />;
}

const s = StyleSheet.create({
	btn: {
		minHeight: 52,
		borderRadius: 14,
		backgroundColor: C.key,
		paddingHorizontal: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	go: { minHeight: 88, borderRadius: 22, backgroundColor: C.ink },
	plain: { backgroundColor: "transparent" },
	num: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
	numMid: { flex: 1, flexDirection: "row", alignItems: "baseline", justifyContent: "center" },
});
