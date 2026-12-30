import type { GpsPoint } from "../engine/walk-points";

let receivePoints: (points: GpsPoint[]) => void = () => {};
export const onWalkPoints = (receive: typeof receivePoints) => {
	receivePoints = receive;
};

export const prepareToWalk = async (): Promise<string | null> =>
	typeof navigator !== "undefined" && "geolocation" in navigator ? null : "This browser can't tell where you are.";

let watchId: number | null = null;
export function syncWalkTracking(shouldTrack: boolean, onError: (error: unknown) => void) {
	if (shouldTrack === (watchId !== null)) return;
	if (watchId !== null) {
		navigator.geolocation.clearWatch(watchId);
		watchId = null;
		return;
	}
	watchId = navigator.geolocation.watchPosition(
		({ coords, timestamp }) =>
			receivePoints([
				{
					lat: coords.latitude,
					lon: coords.longitude,
					at: timestamp,
					accuracy: coords.accuracy,
					speed: coords.speed,
				},
			]),
		(error) => onError(new Error(error.message)),
		{ enableHighAccuracy: true },
	);
}
