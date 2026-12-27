import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { activeSession, currentSet } from "./engine/query";
import type { Data, Walk } from "./engine/types";
import { clock, distance, walkMs } from "./engine/walk";

const CHANNEL = "rest";
const ID = "rest-over";
const WALK = "walk-done";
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
	if (Platform.OS === "android") {
		await Notifications.setNotificationChannelAsync(WALK, {
			name: "Finished walks",
			importance: Notifications.AndroidImportance.DEFAULT,
		});
		await Notifications.setNotificationChannelAsync(CHANNEL, {
			name: "Rest timer",
			importance: Notifications.AndroidImportance.HIGH,
			vibrationPattern: [0, 300, 150, 300],
			lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
		});
	}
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

/** Says a forgotten walk was finished for you. Tapping it opens that walk. */
export function tellWalkEnded(w: Walk) {
	if (!enabled) return;
	Notifications.scheduleNotificationAsync({
		identifier: WALK,
		content: {
			title: "Walk finished for you",
			body: `${distance(w)} ${w.unit} in ${clock(walkMs(w, 0))}. Still going? Tap to keep walking.`,
			data: { walk: w.id },
		},
		trigger: { channelId: WALK },
	}).catch((e) => console.warn("Walk alert:", e));
}
/** Calls back with the walk whose alert was tapped, even if that tap opened the app. */
export function onWalkAlert(open: (id: string) => void) {
	if (!enabled) return () => {};
	const read = (r: Notifications.NotificationResponse | null) => {
		const id = r?.notification.request.content.data?.walk;
		if (typeof id !== "string") return;
		Notifications.clearLastNotificationResponse();
		open(id);
	};
	read(Notifications.getLastNotificationResponse());
	const sub = Notifications.addNotificationResponseReceivedListener(read);
	return () => sub.remove();
}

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
