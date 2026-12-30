import {
	ArrowLeft,
	Bike,
	Download,
	FlagTriangleRight,
	FlaskConical,
	RefreshCw,
	RotateCcw,
	RotateCw,
	Trash2,
	Upload,
} from "lucide-react-native";
import { useState } from "react";
import { Platform } from "react-native";
import { pickBackup, shareBackup } from "../device/backup";
import { connectPeloton, hasHealthConnect } from "../device/health-connect";
import { checkForUpdate, restartToUpdate, useUpdateReady, versionNote } from "../device/updates";
import { activeCycle } from "../engine/cycle";
import { sampleData } from "../engine/sample";
import { endCycle } from "../engine/start-finish";
import { type Data, emptyData } from "../engine/types";
import { act, clearUndo, switchProfile, useData, useProfile } from "../store";
import { ConfirmButton, WideButton } from "../ui/Button";
import { Notice } from "../ui/messages";
import { Panel } from "../ui/Panel";
import { Screen } from "../ui/Screen";
import { Text } from "../ui/Text";

export function Settings({ onBack, onEnded }: { onBack: () => void; onEnded: () => void }) {
	const d = useData();
	const profile = useProfile();
	const ready = useUpdateReady();
	const [update, setUpdate] = useState<string | null>(null);
	const check = async () => {
		setUpdate("Checking for updates…");
		try {
			setUpdate(
				(await checkForUpdate()) ? null : "You're up to date. Bigger versions come as an app file you install.",
			);
		} catch {
			setUpdate("Couldn't check for updates. Try again when you're online.");
		}
	};
	const [peloton, setPeloton] = useState<string | null>(null);
	const connect = async () => {
		setPeloton("Checking…");
		try {
			const n = await connectPeloton();
			setPeloton(
				n
					? `${n} ${n === 1 ? "workout" : "workouts"} from the last 30 days. New ones come in when you open the app.`
					: "Connected, but Peloton hasn't shared anything yet. In the Peloton app, go to Profile, More, Connected Apps & Devices, and turn on Health Connect.",
			);
		} catch (e) {
			setPeloton(e instanceof Error ? e.message : String(e));
		}
	};
	const [message, setMessage] = useState<string | null>(null);
	const [incoming, setIncoming] = useState<Data | null>(null);
	const attempt = (work: () => Promise<void>) =>
		work().catch((e) => setMessage(e instanceof Error ? e.message : String(e)));
	const replace = (next: Data) => {
		if (!act(() => next)) return false;
		clearUndo();
		return true;
	};
	return (
		<Screen title="Settings" back={{ icon: ArrowLeft, label: "Back", onPress: onBack }}>
			{message ? <Notice>{message}</Notice> : null}
			<Panel title="App version" note={versionNote()}>
				{ready || update ? <Text>{ready ? "An update is ready. Your workouts stay as they are." : update}</Text> : null}
				{ready ? (
					<WideButton icon={RotateCw} label="Restart to update" onPress={() => attempt(restartToUpdate)} />
				) : (
					<WideButton icon={RefreshCw} label="Check for updates" onPress={() => void check()} />
				)}
			</Panel>
			{Platform.OS === "web" ? null : (
				<Panel title="Backup" note="Your training lives only on this phone. Save a copy somewhere else now and then.">
					<WideButton icon={Upload} label="Save a backup" onPress={() => attempt(() => shareBackup(d))} />
					{incoming ? (
						<ConfirmButton
							label={`Replace everything with ${Object.keys(incoming.sessions).length} workouts`}
							confirmLabel="Tap again to replace what's on this phone"
							onPress={() => {
								if (replace(incoming)) {
									setIncoming(null);
									setMessage("Backup restored.");
								}
							}}
						/>
					) : (
						<WideButton
							icon={Download}
							label="Restore a backup"
							onPress={() => attempt(async () => setIncoming(await pickBackup()))}
						/>
					)}
				</Panel>
			)}
			{hasHealthConnect && profile === "mine" ? (
				<Panel
					title="Peloton"
					note={peloton ?? "Puts your rides, walks and runs in your history. Walks count toward your miles."}
				>
					<WideButton icon={Bike} label="Get Peloton workouts" onPress={() => void connect()} />
				</Panel>
			) : null}
			{profile === "mine" ? (
				<Panel title="Test profile" note="Try things on sample data. Your own training isn't touched.">
					<WideButton icon={FlaskConical} label="Open the test profile" onPress={() => switchProfile("test")} />
				</Panel>
			) : (
				<Panel title="Sample data" note="Puts the test profile back to how it started.">
					<ConfirmButton
						icon={RotateCcw}
						label="Reset the test profile"
						confirmLabel="Tap again to reset it"
						onPress={() => {
							if (replace(sampleData(Date.now()))) onBack();
						}}
					/>
				</Panel>
			)}
			{activeCycle(d) ? (
				<Panel title="Cycle" note="Ends this cycle and works out new maxes from what you've done so far.">
					<ConfirmButton
						icon={FlagTriangleRight}
						label="End this cycle early"
						confirmLabel="Tap again to end it"
						onPress={() => {
							if (act(endCycle)) {
								clearUndo();
								onEnded();
							}
						}}
					/>
				</Panel>
			) : null}
			<Panel
				title="Start over"
				note={profile === "mine" ? "Deletes all your training." : "Empties the test profile only."}
			>
				<ConfirmButton
					icon={Trash2}
					label="Delete everything"
					confirmLabel="Tap again to delete it all for good"
					onPress={() => {
						if (replace(emptyData())) onBack();
					}}
				/>
			</Panel>
		</Screen>
	);
}
