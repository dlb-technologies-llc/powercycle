import { useState } from "react";
import { Platform } from "react-native";
import { pickBackup, shareBackup } from "../backup";
import { endCycle } from "../engine/actions";
import { type Data, emptyData } from "../engine/types";
import { act, clearUndo, useData } from "../store";
import { Confirm, Notice, Screen, Section, WideButton } from "../ui/core";

export function Settings({ onBack, onEnded }: { onBack: () => void; onEnded: () => void }) {
	const d = useData();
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
		<Screen title="Settings" others={[{ label: "Back", onPress: onBack }]}>
			{message ? <Notice>{message}</Notice> : null}
			{Platform.OS === "web" ? null : (
				<Section title="Backup" note="Your training lives only on this phone. Save a copy somewhere else now and then.">
					<WideButton label="Save a backup" onPress={() => attempt(() => shareBackup(d))} />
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
						<WideButton label="Restore a backup" onPress={() => attempt(async () => setIncoming(await pickBackup()))} />
					)}
				</Section>
			)}
			<Section title="Cycle" note="Ends this cycle and works out new maxes from what you've done so far.">
				<Confirm
					label="End this cycle early"
					sure="Tap again to end it"
					onPress={() => {
						if (act(endCycle)) {
							clearUndo();
							onEnded();
						}
					}}
				/>
			</Section>
			<Section title="Start over" note="Deletes every workout, including any sample data.">
				<Confirm
					label="Delete everything"
					sure="Tap again to delete it all for good"
					onPress={() => {
						if (replace(emptyData())) onEnded();
					}}
				/>
			</Section>
		</Screen>
	);
}
