// Where a walk went. Routes are kept as text in Google's polyline format, about 5 characters a point.
// Each point is stored as the change from the one before, so adding one never rewrites the rest.
// A space starts a new line after a pause.

export type LatLon = [lat: number, lon: number];
/** What the first point of a line is measured from. */
const ORIGIN: LatLon = [0, 0];

const radians = (degrees: number) => (degrees * Math.PI) / 180;
export function metersBetween([lat1, lon1]: LatLon, [lat2, lon2]: LatLon) {
	const haversine =
		Math.sin(radians(lat2 - lat1) / 2) ** 2 +
		Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lon2 - lon1) / 2) ** 2;
	return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

/** Five decimals of a degree, which is about a meter. */
const toWhole = (degrees: number) => Math.round(degrees * 1e5);
/** One number as text: 5 bits a character, lowest first, with a sixth bit set while there's more to come. */
function encodeNumber(value: number) {
	let left = value < 0 ? ~(value << 1) : value << 1;
	let text = "";
	while (left >= 0x20) {
		text += String.fromCharCode((0x20 | (left & 0x1f)) + 63);
		left >>= 5;
	}
	return text + String.fromCharCode(left + 63);
}
const encodePoint = ([lat, lon]: LatLon, from: LatLon) =>
	encodeNumber(toWhole(lat) - toWhole(from[0])) + encodeNumber(toWhole(lon) - toWhole(from[1]));

/** A route with one more point on its last line. */
export const extendRoute = (route: string, from: LatLon, to: LatLon) => route + encodePoint(to, from);
/** A route with a new line begun at a point. */
export const startRouteLine = (route: string, at: LatLon) => `${route}${route && " "}${encodePoint(at, ORIGIN)}`;

/** The end of a route, about this many meters long. Only its last line counts. */
export function routeTail(route: string, meters: number) {
	const line = routeLines(route).at(-1) ?? [];
	let first = line.length - 1;
	let left = meters;
	while (first > 0 && left > 1) {
		left -= metersBetween(line[first] ?? ORIGIN, line[first - 1] ?? ORIGIN);
		first--;
	}
	return line
		.slice(Math.max(0, first))
		.map((point, i, tail) => encodePoint(point, tail[i - 1] ?? ORIGIN))
		.join("");
}

/** The walked lines, one for each stretch between pauses. */
export const routeLines = (route: string): LatLon[][] => route.split(" ").filter(Boolean).map(decodeLine);
function decodeLine(line: string): LatLon[] {
	const points: LatLon[] = [];
	let next = 0;
	const readNumber = () => {
		let value = 0;
		let shift = 0;
		let bits: number;
		do {
			bits = line.charCodeAt(next++) - 63;
			value |= (bits & 0x1f) << shift;
			shift += 5;
		} while (bits >= 0x20);
		return value & 1 ? ~(value >> 1) : value >> 1;
	};
	let lat = 0;
	let lon = 0;
	while (next < line.length) {
		lat += readNumber();
		lon += readNumber();
		points.push([lat / 1e5, lon / 1e5]);
	}
	return points;
}
