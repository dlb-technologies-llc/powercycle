import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const run = (vibrate: () => Promise<void>) => {
	// A phone that can't vibrate, or won't, shouldn't interrupt a workout.
	if (Platform.OS !== "web") vibrate().catch(() => {});
};
/** You tapped something that logged or changed a set. */
export const buzzTap = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
/** Rest is over. */
export const buzzRestOver = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
