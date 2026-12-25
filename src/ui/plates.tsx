import { useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { plateChange, platesFor } from "../engine/maths";
import type { Settings, Unit } from "../engine/types";
import { SlideIn } from "./motion";
import { font, otherPlate, type PlateLook, plates, space } from "./theme";

const useKey = () => `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
const lookOf = (unit: Unit, p: number) => plates[unit][p] ?? otherPlate;

/** A plate seen edge-on: lit from above, with a raised rim on each face. */
function PlateEdge({ look, label, full }: { look: PlateLook; label: string; full: number }) {
	const id = useKey();
	const h = full * look.size;
	const w = look.thick;
	return (
		<Svg width={w} height={h}>
			<Defs>
				<LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
					<Stop offset="0" stopColor="#000" stopOpacity="0.32" />
					<Stop offset="0.1" stopColor="#fff" stopOpacity="0.12" />
					<Stop offset="0.24" stopColor="#fff" stopOpacity="0.42" />
					<Stop offset="0.42" stopColor="#fff" stopOpacity="0" />
					<Stop offset="0.7" stopColor="#000" stopOpacity="0.1" />
					<Stop offset="1" stopColor="#000" stopOpacity="0.5" />
				</LinearGradient>
			</Defs>
			<Rect width={w} height={h} rx={4} fill={look.color} />
			<Rect width={w} height={h} rx={4} fill={`url(#${id})`} />
			<Rect x={3.5} y={2} width={1} height={h - 4} fill="#000" opacity={0.22} />
			<Rect x={w - 4.5} y={2} width={1} height={h - 4} fill="#000" opacity={0.22} />
			<Rect x={0.5} y={0.5} width={w - 1} height={h - 1} rx={3.5} fill="none" stroke="#000" strokeOpacity={0.28} />
			<SvgText
				x={w / 2}
				y={h / 2 + 4.5}
				fontFamily={font.number}
				fontSize={label.length > 2 ? 11.5 : 14}
				fill={look.text}
				textAnchor="middle"
			>
				{label}
			</SvgText>
		</Svg>
	);
}

/** One end of the bar, loaded the way you'd load it. New plates slide on. */
export function LoadedBar({ weight, settings, size = 124 }: { weight: number; settings: Settings; size?: number }) {
	const id = useKey();
	const { side, belowBar } = platesFor(weight, settings);
	const label = side.length ? `Plates per side: ${side.join(", ")}` : belowBar ? "Lighter than the bar" : "Empty bar";
	const steel = (
		<Defs>
			<LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
				<Stop offset="0" stopColor="#7d8791" />
				<Stop offset="0.3" stopColor="#f3f5f7" />
				<Stop offset="0.55" stopColor="#b4bcc4" />
				<Stop offset="1" stopColor="#535c66" />
			</LinearGradient>
		</Defs>
	);
	return (
		<View
			role="img"
			aria-label={label}
			style={{ height: size, justifyContent: "center", marginHorizontal: -space.m, overflow: "hidden" }}
		>
			<View style={{ position: "absolute", left: 0, right: 0 }}>
				<Svg width="100%" height={size}>
					{steel}
					<Rect x={0} y={size / 2 - 5} width={52} height={10} fill={`url(#${id})`} />
					<Rect x={52} y={size / 2 - 9} width="78%" height={18} rx={3} fill={`url(#${id})`} />
					<Rect x={44} y={size / 2 - 21} width={13} height={42} rx={3} fill={`url(#${id})`} />
				</Svg>
			</View>
			<View style={{ flexDirection: "row", alignItems: "center", gap: 2, paddingLeft: 59 }}>
				{side.map((p, i) => (
					<SlideIn key={`${i}-${p}`} from={70}>
						<PlateEdge look={lookOf(settings.unit, p)} label={String(p)} full={size} />
					</SlideIn>
				))}
			</View>
		</View>
	);
}

/** A competition plate, face on. */
export function PlateFace({ weight, unit, color, size }: { weight: number; unit: Unit; color: string; size: number }) {
	const id = useKey();
	return (
		<Svg width={size} height={size} viewBox="0 0 200 200" aria-hidden>
			<Defs>
				<LinearGradient id={`${id}a`} x1="0.2" y1="0" x2="0.8" y2="1">
					<Stop offset="0" stopColor="#fff" stopOpacity="0.38" />
					<Stop offset="0.45" stopColor="#fff" stopOpacity="0" />
					<Stop offset="1" stopColor="#000" stopOpacity="0.42" />
				</LinearGradient>
				<LinearGradient id={`${id}b`} x1="0.2" y1="0" x2="0.8" y2="1">
					<Stop offset="0" stopColor="#000" stopOpacity="0.34" />
					<Stop offset="0.6" stopColor="#000" stopOpacity="0.08" />
					<Stop offset="1" stopColor="#fff" stopOpacity="0.16" />
				</LinearGradient>
				<LinearGradient id={`${id}c`} x1="0.15" y1="0" x2="0.85" y2="1">
					<Stop offset="0" stopColor="#fafbfc" />
					<Stop offset="0.45" stopColor="#aab3bc" />
					<Stop offset="0.6" stopColor="#dfe4e8" />
					<Stop offset="1" stopColor="#6d7782" />
				</LinearGradient>
				<RadialGradient id={`${id}d`} cx="0.5" cy="0.5" r="0.5">
					<Stop offset="0.6" stopColor="#0c1015" />
					<Stop offset="1" stopColor="#343c45" />
				</RadialGradient>
			</Defs>
			<Circle cx={100} cy={100} r={99} fill={color} />
			<Circle cx={100} cy={100} r={99} fill={`url(#${id}a)`} />
			<Circle cx={100} cy={100} r={90} fill={color} />
			<Circle cx={100} cy={100} r={90} fill={`url(#${id}b)`} />
			<Circle cx={100} cy={100} r={83} fill={color} />
			<Circle cx={100} cy={100} r={83} fill={`url(#${id}a)`} opacity={0.55} />
			<Circle cx={100} cy={100} r={39} fill="#000" opacity={0.25} />
			<Circle cx={100} cy={99} r={35} fill={`url(#${id}c)`} />
			<Circle cx={100} cy={99} r={28} fill="none" stroke="#000" strokeOpacity={0.22} />
			<Circle cx={100} cy={99} r={13} fill={`url(#${id}d)`} />
			<G fontFamily={font.number} fill="#fff">
				<SvgText x={100} y={50} fontSize={String(weight).length > 3 ? 30 : 38} textAnchor="middle">
					{weight}
				</SvgText>
				<SvgText x={100} y={167} fontSize={22} textAnchor="middle">
					{unit}
				</SvgText>
			</G>
		</Svg>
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
