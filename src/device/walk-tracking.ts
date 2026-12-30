import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import type { GpsPoint } from "../engine/walk-points";

// Follows a walk with the screen off. Android shows a notification the whole time, which is also
// what lets it work with location allowed only while using the app.
const TASK = "walk";

let receivePoints: (points: GpsPoint[]) => void = () => {};
export const onWalkPoints = (receive: typeof receivePoints) => {
	receivePoints = receive;
};

// Android can start the app for this task with no screen at all. So it must be defined as this file loads, and
// this file must load with the app: index.ts imports App.tsx, which imports store.ts, which imports this.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
	if (error) return console.warn("Walk:", error.message);
	receivePoints(
		data.locations.map(({ coords, timestamp }) => ({
			lat: coords.latitude,
			lon: coords.longitude,
			at: timestamp,
			accuracy: coords.accuracy,
			speed: coords.speed,
		})),
	);
});

/** Asks for what a walk needs. Returns what's wrong, or null if it's ready. */
export async function prepareToWalk(): Promise<string | null> {
	const { granted, android } = await Location.requestForegroundPermissionsAsync();
	if (!granted) return "Allow location for this app in Android's settings, so it can measure your walk.";
	if (android?.accuracy === "coarse")
		return "Turn on precise location for this app in Android's settings. Without it, the distance would be a guess.";
	// Offers to turn it on without leaving the app. Saying no is an answer, not an error.
	if (!(await Location.hasServicesEnabledAsync())) await Location.enableNetworkProviderAsync().catch(() => {});
	return (await Location.hasServicesEnabledAsync())
		? null
		: "Location is turned off on your phone. Turn it on to walk.";
}

// Calls run one at a time, so a quick pause and resume can't cross over.
let queue: Promise<unknown> = Promise.resolve();
/** Starts or stops measuring, if it isn't already that way. */
export function syncWalkTracking(shouldTrack: boolean, onError: (error: unknown) => void) {
	queue = queue
		.then(async () => {
			const isTracking = await Location.hasStartedLocationUpdatesAsync(TASK);
			if (shouldTrack === isTracking) return;
			if (!shouldTrack) return Location.stopLocationUpdatesAsync(TASK);
			await Location.startLocationUpdatesAsync(TASK, {
				accuracy: Location.Accuracy.BestForNavigation,
				timeInterval: 2000,
				distanceInterval: 0,
				activityType: Location.ActivityType.Fitness,
				foregroundService: {
					notificationTitle: "Measuring your walk",
					notificationBody: "Tap to open it.",
				},
			});
		})
		.catch(onError);
}
