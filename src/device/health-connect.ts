import {
	aggregateRecord,
	ExerciseType,
	getGrantedPermissions,
	getSdkStatus,
	initialize,
	type Permission,
	readRecords,
	requestPermission,
	SdkAvailabilityStatus,
} from "react-native-health-connect";
import { saveCardio } from "../engine/cardio";
import type { Cardio } from "../engine/types";
import { act, getProfile } from "../store";

// Reads Peloton workouts from Health Connect, the health data store built into Android. We never write to it.
const PELOTON_PACKAGE_PREFIX = "com.onepeloton.";
const PERMISSIONS: Permission[] = (
	["ExerciseSession", "Distance", "ActiveCaloriesBurned", "TotalCaloriesBurned", "HeartRate"] as const
).map((recordType) => ({ accessType: "read", recordType }));
const KIND_BY_EXERCISE: Record<number, Cardio["kind"]> = {
	[ExerciseType.BIKING]: "ride",
	[ExerciseType.BIKING_STATIONARY]: "ride",
	[ExerciseType.WALKING]: "walk",
	[ExerciseType.HIKING]: "walk",
	[ExerciseType.RUNNING]: "run",
	[ExerciseType.RUNNING_TREADMILL]: "run",
	[ExerciseType.ROWING]: "row",
	[ExerciseType.ROWING_MACHINE]: "row",
};
/** Health Connect only shows an app the last 30 days or so. What's been brought in is kept for good. */
const LOOKBACK_MS = 30 * 86_400_000;

export const hasHealthConnect: boolean = true;

const isAvailable = async () => (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE && (await initialize());
const isAllowed = async () =>
	(await getGrantedPermissions()).some(
		(permission) => permission.accessType === "read" && permission.recordType === "ExerciseSession",
	);

const between = (from: number, to: number) => ({
	operator: "between" as const,
	startTime: new Date(from).toISOString(),
	endTime: new Date(to).toISOString(),
});

/** What was measured during one workout. Peloton may leave any of it out, and you may not have allowed it all. */
async function readMeasurements(startedAt: number, endedAt: number, app: string) {
	const during = { timeRangeFilter: between(startedAt, endedAt), dataOriginFilter: [app] };
	const [distance, active, total, heart] = await Promise.all([
		aggregateRecord({ recordType: "Distance", ...during }).catch(() => null),
		aggregateRecord({ recordType: "ActiveCaloriesBurned", ...during }).catch(() => null),
		aggregateRecord({ recordType: "TotalCaloriesBurned", ...during }).catch(() => null),
		aggregateRecord({ recordType: "HeartRate", ...during }).catch(() => null),
	]);
	// Zero means nothing was recorded, so it's left blank too.
	return {
		meters: distance?.DISTANCE?.inMeters || null,
		calories:
			Math.round(active?.ACTIVE_CALORIES_TOTAL?.inKilocalories || total?.ENERGY_TOTAL?.inKilocalories || 0) || null,
		heartRate: Math.round(heart?.BPM_AVG || 0) || null,
	};
}

async function importWorkouts(): Promise<number> {
	const now = Date.now();
	const { records } = await readRecords("ExerciseSession", { timeRangeFilter: between(now - LOOKBACK_MS, now) });
	const found: Omit<Cardio, "hidden">[] = [];
	for (const record of records) {
		const id = record.metadata?.id;
		const app = record.metadata?.dataOrigin;
		const kind = KIND_BY_EXERCISE[record.exerciseType];
		if (!id || !app?.startsWith(PELOTON_PACKAGE_PREFIX) || !kind) continue;
		const startedAt = Date.parse(record.startTime);
		const endedAt = Date.parse(record.endTime);
		const measured = await readMeasurements(startedAt, endedAt, app);
		found.push({ id, kind, title: record.title ?? "", startedAt, endedAt, ...measured, updatedAt: now });
	}
	// The test profile is for made-up data, so real workouts never go there.
	if (getProfile() === "mine" && !act((d) => saveCardio(d, found)))
		throw new Error("Your Peloton workouts couldn't be saved. Try again.");
	return found.length;
}

// Opening the app and tapping the button can overlap, so both share one import.
let importing: Promise<number> | null = null;
const importOnce = () => {
	importing ??= importWorkouts().finally(() => {
		importing = null;
	});
	return importing;
};

/** Quietly looks for new workouts, if you've connected. */
export async function refreshPeloton() {
	if (getProfile() === "mine" && (await isAvailable()) && (await isAllowed())) await importOnce();
}

/** Asks for access the first time, then brings workouts in. Returns how many Peloton has shared. */
export async function connectPeloton(): Promise<number> {
	if (!(await isAvailable()))
		throw new Error("Health Connect isn't available on this phone. Update Android and try again.");
	if (!(await isAllowed())) await requestPermission(PERMISSIONS);
	if (!(await isAllowed()))
		throw new Error("Allow Exercise for this app in Android's settings, under Health Connect, then try again.");
	return importOnce();
}
