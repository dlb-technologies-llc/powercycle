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
import { saveCardio } from "./engine/cardio";
import type { Cardio } from "./engine/types";
import { act, getProfile } from "./store";

// Reads Peloton workouts from Health Connect, the health data store built into Android. We never write to it.
const PELOTON = "com.onepeloton.";
const NEEDS: Permission[] = (
	["ExerciseSession", "Distance", "ActiveCaloriesBurned", "TotalCaloriesBurned", "HeartRate"] as const
).map((recordType) => ({ accessType: "read", recordType }));
const KIND: Record<number, Cardio["kind"]> = {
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
const REACH = 30 * 86_400_000;

const available = async () => (await getSdkStatus()) === SdkAvailabilityStatus.SDK_AVAILABLE && (await initialize());
const allowed = async () =>
	(await getGrantedPermissions()).some((p) => p.accessType === "read" && p.recordType === "ExerciseSession");

async function bringIn(): Promise<number> {
	const now = Date.now();
	const between = (from: number, to: number) => ({
		operator: "between" as const,
		startTime: new Date(from).toISOString(),
		endTime: new Date(to).toISOString(),
	});
	const { records } = await readRecords("ExerciseSession", { timeRangeFilter: between(now - REACH, now) });
	const found: Omit<Cardio, "hidden">[] = [];
	for (const x of records) {
		const id = x.metadata?.id;
		const from = x.metadata?.dataOrigin;
		const kind = KIND[x.exerciseType];
		if (!id || !from?.startsWith(PELOTON) || !kind) continue;
		const startedAt = Date.parse(x.startTime);
		const endedAt = Date.parse(x.endTime);
		const during = { timeRangeFilter: between(startedAt, endedAt), dataOriginFilter: [from] };
		// Peloton may leave any of these out, and you may not have allowed them all.
		const [far, active, total, heart] = await Promise.all([
			aggregateRecord({ recordType: "Distance", ...during }).catch(() => null),
			aggregateRecord({ recordType: "ActiveCaloriesBurned", ...during }).catch(() => null),
			aggregateRecord({ recordType: "TotalCaloriesBurned", ...during }).catch(() => null),
			aggregateRecord({ recordType: "HeartRate", ...during }).catch(() => null),
		]);
		found.push({
			id,
			kind,
			title: x.title ?? "",
			startedAt,
			endedAt,
			meters: far?.DISTANCE?.inMeters || null,
			calories:
				Math.round(active?.ACTIVE_CALORIES_TOTAL?.inKilocalories || total?.ENERGY_TOTAL?.inKilocalories || 0) || null,
			heartRate: Math.round(heart?.BPM_AVG || 0) || null,
			updatedAt: now,
		});
	}
	// The test profile is for made-up data, so real workouts never go there.
	if (getProfile() === "mine") act((d) => saveCardio(d, found));
	return found.length;
}

let busy: Promise<number> | null = null;
const once = () => {
	busy ??= bringIn().finally(() => {
		busy = null;
	});
	return busy;
};
/** Quietly looks for new workouts, if you've connected. */
export async function refreshCardio() {
	if (getProfile() === "mine" && (await available()) && (await allowed())) await once();
}
/** Asks for access the first time, then brings workouts in. Returns how many Peloton has shared. */
export async function connectCardio(): Promise<number> {
	if (!(await available()))
		throw new Error("Health Connect isn't available on this phone. Update Android and try again.");
	if (!(await allowed())) await requestPermission(NEEDS);
	if (!(await allowed()))
		throw new Error("Allow Exercise for this app in Android's settings, under Health Connect, then try again.");
	return once();
}
export const canConnect = true;
