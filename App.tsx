import { HankenGrotesk_500Medium } from "@expo-google-fonts/hanken-grotesk/500Medium";
import { HankenGrotesk_700Bold } from "@expo-google-fonts/hanken-grotesk/700Bold";
import { SairaSemiCondensed_600SemiBold } from "@expo-google-fonts/saira-semi-condensed/600SemiBold";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, BackHandler, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { closeStale } from "./src/engine/actions";
import { activeCycle, activeSession } from "./src/engine/query";
import { setUpRestAlert } from "./src/rest-alert";
import { History } from "./src/screens/History";
import { Home } from "./src/screens/Home";
import { Settings } from "./src/screens/Settings";
import { Setup } from "./src/screens/Setup";
import { Workout } from "./src/screens/Workout";
import { act, dismissError, getData, open, useData, useError } from "./src/store";
import { ErrorBanner, Screen as Page, T } from "./src/ui/core";
import { neutral } from "./src/ui/theme";

SplashScreen.preventAutoHideAsync();
let failure: string | null = null;
try {
	open();
} catch (e) {
	failure = e instanceof Error ? e.message : String(e);
}
setUpRestAlert().catch((e) => console.warn("Rest alert setup:", e));

type Screen = "home" | "workout" | "history" | "settings" | "setup";

export default function App() {
	const [ready, fontError] = useFonts({
		HankenGrotesk_500Medium,
		HankenGrotesk_700Bold,
		SairaSemiCondensed_600SemiBold,
	});
	const show = ready || !!fontError;
	useEffect(() => {
		if (show) SplashScreen.hideAsync();
	}, [show]);
	if (!show) return null;
	return (
		<SafeAreaProvider>
			<StatusBar style="dark" />
			<View style={{ flex: 1, backgroundColor: neutral.control }}>
				<View style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" }}>
					{failure ? <Failed why={failure} /> : <Main />}
				</View>
			</View>
		</SafeAreaProvider>
	);
}

const Failed = ({ why }: { why: string }) => (
	<Page title="Your training data couldn't be opened">
		<T>Nothing has been deleted. Don't uninstall the app, since that would erase it.</T>
		<T soft>{why}</T>
	</Page>
);

function Main() {
	const d = useData();
	const error = useError();
	// Reopening mid-workout goes straight back to the set.
	const [screen, go] = useState<Screen>(() => (activeSession(getData()) ? "workout" : "home"));
	const cycle = activeCycle(d);
	const session = activeSession(d);
	const home = () => go("home");

	useEffect(() => {
		const back = BackHandler.addEventListener("hardwareBackPress", () => {
			if (screen === "home" || !cycle) return false;
			go("home");
			return true;
		});
		return () => back.remove();
	}, [screen, cycle]);
	useEffect(() => {
		const sub = AppState.addEventListener("change", (state) => {
			if (state === "active") act(closeStale);
		});
		return () => sub.remove();
	}, []);

	const page = !cycle ? (
		<Setup key="first" onDone={home} />
	) : screen === "workout" && session ? (
		<Workout session={session} onLeave={home} />
	) : screen === "history" ? (
		<History onBack={home} />
	) : screen === "settings" ? (
		<Settings onBack={home} onEnded={home} />
	) : screen === "setup" ? (
		<Setup key="next" onDone={home} onBack={home} />
	) : (
		<Home cycle={cycle} open={!!session} go={go} />
	);
	return (
		<>
			{page}
			{error ? <ErrorBanner onPress={dismissError}>{error}</ErrorBanner> : null}
		</>
	);
}
