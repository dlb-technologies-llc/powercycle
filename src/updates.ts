import * as Updates from "expo-updates";
import { AppState } from "react-native";

const shortDate = (d: Date) =>
	d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Downloads a new version if there is one, and says whether it did. It waits until you restart, so it never interrupts a workout. */
export async function checkForUpdate() {
	if (!Updates.isEnabled) return false;
	const { isAvailable } = await Updates.checkForUpdateAsync();
	if (isAvailable) await Updates.fetchUpdateAsync();
	return isAvailable;
}
// Android can keep an app open for days, so look whenever you come back to it, not only when it starts.
export const watchForUpdates = () => {
	const sub = AppState.addEventListener("change", (state) => {
		if (state === "active") checkForUpdate().catch(() => {}); // offline is normal; it tries again next time
	});
	return () => sub.remove();
};
export const useUpdateReady = () => Updates.useUpdates().isUpdatePending;
export const restart = () => Updates.reloadAsync();
export const versionNote = () => {
	const { runtimeVersion, createdAt, isEmbeddedLaunch } = Updates;
	return `Version ${runtimeVersion ?? "unknown"}${createdAt && !isEmbeddedLaunch ? `, updated ${shortDate(createdAt)}` : ""}`;
};
