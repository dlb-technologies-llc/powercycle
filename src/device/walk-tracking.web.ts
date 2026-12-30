import type { Point } from "./engine/walk";

let receive: (points: Point[]) => void = () => {};
export const onPoints = (fn: typeof receive) => {
	receive = fn;
};
export const readyToWalk = async (): Promise<string | null> =>
	typeof navigator !== "undefined" && "geolocation" in navigator ? null : "This browser can't tell where you are.";

let watch: number | null = null;
export function syncTracking(on: boolean, onError: (e: unknown) => void) {
	if (on === (watch !== null)) return;
	if (!on) {
		if (watch !== null) navigator.geolocation.clearWatch(watch);
		watch = null;
		return;
	}
	watch = navigator.geolocation.watchPosition(
		({ coords, timestamp }) =>
			receive([
				{
					lat: coords.latitude,
					lon: coords.longitude,
					at: timestamp,
					accuracy: coords.accuracy,
					speed: coords.speed,
				},
			]),
		(e) => onError(new Error(e.message)),
		{ enableHighAccuracy: true },
	);
}
