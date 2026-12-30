import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { activeSession, currentSet } from "../engine/session";
import type { Data, Walk } from "../engine/types";
import { formatDistance, formatDuration, walkMs } from "../engine/walk-stats";

// Phones remember these, so they can't change.
const REST_CHANNEL = "rest";
const REST_ALERT = "rest-over";
const WALK_CHANNEL = "walk-done";
const WALK_ALERT = "walk-done";

export async function setUpNotifications() {
	Notifications.setNotificationHandler({
		// With the app open the screen already shows a rest ending, so just make the sound. A walk that
		// was finished for you isn't on screen, so that one shows.
		handleNotification: async ({ request }) => ({
			shouldShowBanner: request.identifier === WALK_ALERT,
			shouldShowList: request.identifier === WALK_ALERT,
			shouldPlaySound: true,
			shouldSetBadge: false,
		}),
	});
	if (Platform.OS !== "android") return;
	await Notifications.setNotificationChannelAsync(WALK_CHANNEL, {
		name: "Finished walks",
		importance: Notifications.AndroidImportance.DEFAULT,
	});
	await Notifications.setNotificationChannelAsync(REST_CHANNEL, {
		name: "Rest timer",
		importance: Notifications.AndroidImportance.HIGH,
		vibrationPattern: [0, 300, 150, 300],
		lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
	});
}

/** Asks if it may send notifications, and returns the answer. */
export const askToNotify = async () => (await Notifications.requestPermissionsAsync()).granted;

// Taps can come faster than the system answers, so calls run one at a time.
let queue: Promise<unknown> = Promise.resolve();
/** Makes the scheduled alert match the rest you're on, or removes it if you're not resting. */
export function syncRestAlert(d: Data) {
	const { rest } = d;
	const session = activeSession(d);
	const next = session && currentSet(d, session);
	queue = queue
		.then(async () => {
			await Notifications.cancelScheduledNotificationAsync(REST_ALERT);
			await Notifications.dismissNotificationAsync(REST_ALERT);
			if (!rest || !next || rest.endsAt <= Date.now() + 500) return;
			const load = next.weight ? `${next.weight} ${next.unit}` : "bodyweight";
			await Notifications.scheduleNotificationAsync({
				identifier: REST_ALERT,
				content: { title: "Rest over", body: `${next.exercise}: ${load}, ${next.reps} reps`, sound: true },
				// `alarmClock` is the one kind Android never delays to save battery.
				trigger: {
					type: Notifications.SchedulableTriggerInputTypes.DATE,
					date: rest.endsAt,
					channelId: REST_CHANNEL,
					delivery: "alarmClock",
				},
			});
		})
		.catch((error) => console.warn("Rest alert:", error));
}

/** Says a forgotten walk was finished for you. Tapping it opens that walk. */
export function showWalkEndedAlert(walk: Walk) {
	Notifications.scheduleNotificationAsync({
		identifier: WALK_ALERT,
		content: {
			title: "Walk finished for you",
			body: `${formatDistance(walk)} ${walk.unit} in ${formatDuration(walkMs(walk, 0))}. Still going? Tap to keep walking.`,
			data: { walk: walk.id },
		},
		trigger: { channelId: WALK_CHANNEL },
	}).catch((error) => console.warn("Walk alert:", error));
}

/** Calls back with the walk whose alert was tapped, even if that tap opened the app. */
export function onWalkAlertTapped(open: (walkId: string) => void) {
	const read = (response: Notifications.NotificationResponse | null) => {
		const walkId = response?.notification.request.content.data?.walk;
		if (typeof walkId !== "string") return;
		Notifications.clearLastNotificationResponse();
		open(walkId);
	};
	read(Notifications.getLastNotificationResponse());
	const subscription = Notifications.addNotificationResponseReceivedListener(read);
	return () => subscription.remove();
}
