import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { activeSession, currentSet } from "./engine/query";
import type { Data } from "./engine/types";

const CHANNEL = "rest";
const ID = "rest-over";
const enabled = Platform.OS !== "web";

export async function setUpRestAlert() {
	if (!enabled) return;
	Notifications.setNotificationHandler({
		// With the app open the screen already shows it, so just make the sound.
		handleNotification: async () => ({
			shouldShowBanner: false,
			shouldShowList: false,
			shouldPlaySound: true,
			shouldSetBadge: false,
		}),
	});
	if (Platform.OS === "android")
		await Notifications.setNotificationChannelAsync(CHANNEL, {
			name: "Rest timer",
			importance: Notifications.AndroidImportance.HIGH,
			vibrationPattern: [0, 300, 150, 300],
			lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
		});
}

export async function askToNotify(): Promise<boolean> {
	if (!enabled) return false;
	return (await Notifications.requestPermissionsAsync()).granted;
}

const schedule = (at: number, title: string, body: string) =>
	Notifications.scheduleNotificationAsync({
		identifier: ID,
		content: { title, body, sound: true },
		// `alarmClock` is the one kind Android never delays to save battery.
		trigger: {
			type: Notifications.SchedulableTriggerInputTypes.DATE,
			date: at,
			channelId: CHANNEL,
			delivery: "alarmClock",
		},
	});

// Taps can come faster than the system answers, so calls run one at a time.
let queue: Promise<unknown> = Promise.resolve();
const enqueue = (work: () => Promise<unknown>) => {
	queue = queue.then(work).catch((e) => console.warn("Rest alert:", e));
	return queue;
};

export function syncRestAlert(d: Data) {
	if (!enabled) return;
	const { rest } = d;
	const session = activeSession(d);
	const next = session && currentSet(d, session);
	enqueue(async () => {
		await Notifications.cancelScheduledNotificationAsync(ID);
		await Notifications.dismissNotificationAsync(ID);
		if (rest && next && rest.endsAt > Date.now() + 500)
			await schedule(
				rest.endsAt,
				"Rest over",
				`${next.exercise}: ${next.weight ? `${next.weight} ${next.unit}` : "bodyweight"}, ${next.reps} reps`,
			);
	});
}

export const testRestAlert = () =>
	enqueue(() => schedule(Date.now() + 15_000, "Rest over", "The alert works with your phone locked."));
