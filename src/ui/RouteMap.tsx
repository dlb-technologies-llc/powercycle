import { Camera, GeoJSONSource, Layer, Map as MapView } from "@maplibre/maplibre-react-native";
import { memo } from "react";
import { View } from "react-native";
import type { LatLon } from "../engine/route";
import { DARK, LIGHT } from "./theme";

// Free street maps from OpenStreetMap data, with no account or key. Offline, you still see your line.
const STYLE = "https://tiles.openfreemap.org/styles/fiord";

/**
 * Your route on a map. `live` follows you; otherwise it shows the whole walk.
 * The walk screen ticks every second, and this only redraws when the route grows.
 */
export const RouteMap = memo(function RouteMap({ lines, live }: { lines: LatLon[][]; live?: boolean }) {
	const all = lines.flat();
	const here = all.at(-1);
	if (!here) return null;
	const lats = all.map((x) => x[0]);
	const lons = all.map((x) => x[1]);
	const pad = 0.0004; // so a very short walk isn't zoomed in to nothing
	const point = (type: "start" | "end", [lat, lon]: LatLon) => ({
		type: "Feature" as const,
		properties: { type },
		geometry: { type: "Point" as const, coordinates: [lon, lat] },
	});
	return (
		<View className="border-border h-[280px] overflow-hidden rounded-xl border" aria-label="Map of your walk">
			<MapView
				style={{ flex: 1 }}
				mapStyle={STYLE}
				androidView="texture"
				dragPan={!live}
				touchRotate={false}
				touchPitch={false}
				compass={false}
				logo={false}
				tintColor={LIGHT}
			>
				{live ? (
					<Camera center={[here[1], here[0]]} zoom={16} duration={600} easing="ease" />
				) : (
					<Camera
						initialViewState={{
							bounds: [
								lons.reduce((a, b) => Math.min(a, b)) - pad,
								lats.reduce((a, b) => Math.min(a, b)) - pad,
								lons.reduce((a, b) => Math.max(a, b)) + pad,
								lats.reduce((a, b) => Math.max(a, b)) + pad,
							],
							padding: { top: 28, right: 28, bottom: 28, left: 28 },
						}}
					/>
				)}
				<GeoJSONSource
					id="route"
					data={{
						type: "Feature",
						properties: {},
						geometry: {
							type: "MultiLineString",
							coordinates: lines.filter((l) => l.length > 1).map((l) => l.map(([lat, lon]) => [lon, lat])),
						},
					}}
				>
					<Layer
						id="route-line"
						type="line"
						layout={{ "line-cap": "round", "line-join": "round" }}
						paint={{ "line-color": LIGHT, "line-width": 4 }}
					/>
				</GeoJSONSource>
				<GeoJSONSource
					id="ends"
					data={{
						type: "FeatureCollection",
						features: [...(all[0] ? [point("start", all[0])] : []), point("end", here)],
					}}
				>
					<Layer
						id="ends-dots"
						type="circle"
						paint={{
							"circle-radius": 6,
							"circle-color": ["match", ["get", "type"], "end", LIGHT, DARK],
							"circle-stroke-color": LIGHT,
							"circle-stroke-width": 2.5,
						}}
					/>
				</GeoJSONSource>
			</MapView>
		</View>
	);
});
