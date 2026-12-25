import { ArrowLeft, Download, FlagTriangleRight, Trash2, Upload } from "lucide-react-native";
import { useState } from "react";
import { Platform } from "react-native";
import { pickBackup, shareBackup } from "../backup";
import { endCycle } from "../engine/actions";
import { type Data, emptyData } from "../engine/types";
import { act, clearUndo, useData } from "../store";
import { Confirm, Notice, Panel, Screen, T, WideButton } from "../ui/core";
import { versionNote } from "../updates";

export function Settings({ onBack, onEnded }: { onBack: () => void; onEnded: () => void }) {
	const d = useData();
	const version = versionNote();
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
			{Platform.OS === "web" ? null : (
				<Panel title="Backup" note="Your training lives only on this phone. Save a copy somewhere else now and then.">
					<WideButton icon={Upload} label="Save a backup" onPress={() => attempt(() => shareBackup(d))} />
					{incoming ? (
						<Confirm
							label={`Replace everything with ${Object.keys(incoming.sessions).length} workouts`}
							sure="Tap again to replace what's on this phone"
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
			<Panel title="Cycle" note="Ends this cycle and works out new maxes from what you've done so far.">
				<Confirm
					icon={FlagTriangleRight}
					label="End this cycle early"
					sure="Tap again to end it"
					onPress={() => {
						if (act(endCycle)) {
							clearUndo();
							onEnded();
						}
					}}
				/>
			</Panel>
			<Panel title="Start over" note="Deletes every workout, including any sample data.">
				<Confirm
					icon={Trash2}
					label="Delete everything"
					sure="Tap again to delete it all for good"
					onPress={() => {
						if (replace(emptyData())) onEnded();
					}}
				/>
			</Panel>
			{version ? (
				<T as="small" soft>
					{version}
				</T>
			) : null}
		</Screen>
	);
}
