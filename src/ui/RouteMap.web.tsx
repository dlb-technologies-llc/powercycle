import { View } from "react-native";
import Svg, { Polyline } from "react-native-svg";
import type { LatLon } from "../engine/route";
import { LIGHT } from "./theme";

/** The browser version is only for development, so it draws the line without the streets. */
export function RouteMap({ lines }: { lines: LatLon[][]; live?: boolean }) {
	const all = lines.flat();
	const first = all[0];
	if (!first) return null;
	const squash = Math.cos((first[0] * Math.PI) / 180);
	const xs = all.map((p) => p[1] * squash);
	const ys = all.map((p) => -p[0]);
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const size = Math.max(Math.max(...xs) - left, Math.max(...ys) - top, 0.0005);
	return (
		<View className="border-border bg-card h-[280px] rounded-xl border p-6" role="img" aria-label="Map of your walk">
			<Svg width="100%" height="100%" viewBox="-2 -2 104 104">
				{lines.map((line, i) => (
					<Polyline
						key={i}
						points={line
							.map(([lat, lon]) => `${((lon * squash - left) / size) * 100},${((-lat - top) / size) * 100}`)
							.join(" ")}
						fill="none"
						stroke={LIGHT}
						strokeWidth={2}
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				))}
			</Svg>
		</View>
	);
}
