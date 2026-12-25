import { Archivo_500Medium } from "@expo-google-fonts/archivo/500Medium";
import { Archivo_700Bold } from "@expo-google-fonts/archivo/700Bold";
import { ArchivoBlack_400Regular } from "@expo-google-fonts/archivo-black/400Regular";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, BackHandler, Pressable, View } from "react-native";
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
import { C, Tx } from "./src/ui/kit";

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
	const [ready, fontError] = useFonts({ Archivo_500Medium, Archivo_700Bold, ArchivoBlack_400Regular });
	const show = ready || !!fontError;
	useEffect(() => {
		if (show) SplashScreen.hideAsync();
	}, [show]);
	if (!show) return null;
	return (
		<SafeAreaProvider>
			<StatusBar style="dark" />
			<View style={{ flex: 1, backgroundColor: C.key }}>
				<View style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" }}>
					{failure ? <Failed why={failure} /> : <Main />}
				</View>
			</View>
		</SafeAreaProvider>
	);
}

const Failed = ({ why }: { why: string }) => (
	<View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 10, backgroundColor: C.paper }}>
		<Tx bold size={22}>
			Your training data couldn't be opened
		</Tx>
		<Tx>Nothing has been deleted. Don't uninstall the app, since that would erase it.</Tx>
		<Tx soft>{why}</Tx>
	</View>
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
			{error ? (
				<Pressable
					role="alert"
					onPress={dismissError}
					style={{
						position: "absolute",
						left: 12,
						right: 12,
						bottom: 24,
						padding: 16,
						borderRadius: 14,
						backgroundColor: C.red,
					}}
				>
					<Tx bold style={{ color: C.paper }}>
						{error}
					</Tx>
				</Pressable>
			) : null}
		</>
	);
}
