import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { PortalHost } from "@rn-primitives/portal";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { AppState, BackHandler, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Uniwind } from "uniwind";
import "./src/global.css";
import { refreshPeloton } from "./src/device/health-connect";
import { onWalkAlertTapped, setUpNotifications } from "./src/device/notifications";
import { watchForUpdates } from "./src/device/updates";
import { activeCycle } from "./src/engine/cycle";
import { activeSession } from "./src/engine/session";
import { activeWalk } from "./src/engine/walk";
import { usePlan } from "./src/plan";
import { Exercises } from "./src/screens/Exercises";
import { History } from "./src/screens/History";
import { Home } from "./src/screens/Home";
import { Progress } from "./src/screens/Progress";
import { Settings } from "./src/screens/Settings";
import { Setup } from "./src/screens/Setup";
import { Walk } from "./src/screens/Walk";
import { Workout } from "./src/screens/Workout";
import {
	closeLeftBehind,
	dismissError,
	getData,
	openStore,
	switchProfile,
	useData,
	useError,
	useProfile,
} from "./src/store";
import { Screen as Page, ScreenBanner, ScreenError } from "./src/ui/Screen";
import { Text } from "./src/ui/Text";

Uniwind.setTheme("dark");
SplashScreen.preventAutoHideAsync();
let failure: string | null = null;
try {
	openStore();
} catch (e) {
	failure = e instanceof Error ? e.message : String(e);
}
setUpNotifications().catch((e) => console.warn("Notification setup:", e));

type Screen = "home" | "workout" | "exercises" | "walk" | "progress" | "history" | "settings" | "setup";

export default function App() {
	const [ready, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
	const show = ready || !!fontError;
	useEffect(() => {
		if (show) SplashScreen.hideAsync();
	}, [show]);
	if (!show) return null;
	return (
		<SafeAreaProvider>
			<View className="bg-background flex-1">
				<View className="w-full max-w-[520px] flex-1 self-center">
					{failure ? <Failed why={failure} /> : <Profiles />}
					<PortalHost />
				</View>
			</View>
		</SafeAreaProvider>
	);
}

const Failed = ({ why }: { why: string }) => (
	<Page title="Your training data couldn't be opened">
		<Text>Nothing has been deleted. Don't uninstall the app, since that would erase it.</Text>
		<Text soft>{why}</Text>
	</Page>
);

const BACK = { text: "Test profile", label: "Back to my training", onPress: () => void switchProfile("mine") };
/** Each profile starts on its own screen, and the test one says so everywhere. */
function Profiles() {
	const profile = useProfile();
	return (
		<ScreenBanner value={profile === "test" ? BACK : null}>
			<Main key={profile} />
		</ScreenBanner>
	);
}

function Main() {
	const d = useData();
	const error = useError();
	// Reopening mid-workout goes straight back to the set.
	const [screen, go] = useState<Screen>(() =>
		activeSession(getData()) ? "workout" : activeWalk(getData()) ? "walk" : "home",
	);
	const cycle = activeCycle(d);
	const session = activeSession(d);
	const plan = usePlan(cycle);
	const home = () => go("home");
	// Kept after it ends, so you see the result.
	const walking = activeWalk(d)?.id;
	const [walkId, setWalkId] = useState(walking);
	if (walking && walking !== walkId) setWalkId(walking);

	useEffect(() => {
		const back = BackHandler.addEventListener("hardwareBackPress", () => {
			if (screen === "home") return false;
			go("home");
			return true;
		});
		return () => back.remove();
	}, [screen]);
	useEffect(() => {
		const refresh = () => refreshPeloton().catch((e) => console.warn("Peloton:", e));
		refresh();
		const sub = AppState.addEventListener("change", (state) => {
			if (state !== "active") return;
			closeLeftBehind();
			refresh();
		});
		return () => sub.remove();
	}, []);

	useEffect(watchForUpdates, []);
	useEffect(
		() =>
			onWalkAlertTapped((id) => {
				if (!getData().walks[id]) return;
				setWalkId(id);
				go("walk");
			}),
		[],
	);

	const start = () => {
		if (plan?.start()) go("workout");
	};
	const page =
		screen === "workout" && session ? (
			<Workout session={session} onLeave={home} />
		) : screen === "exercises" && plan && !plan.isUnderWay ? (
			<Exercises plan={plan} onStart={start} onBack={home} />
		) : screen === "walk" && walkId ? (
			<Walk key={walkId} id={walkId} onLeave={home} />
		) : screen === "progress" ? (
			<Progress onBack={home} />
		) : screen === "history" ? (
			<History onBack={home} />
		) : screen === "settings" ? (
			<Settings onBack={home} onEnded={() => go("setup")} />
		) : screen === "setup" ? (
			<Setup onDone={home} onBack={home} />
		) : (
			<Home cycle={cycle} plan={plan} go={go} />
		);
	return <ScreenError value={error ? { text: error, onClose: dismissError } : null}>{page}</ScreenError>;
}
