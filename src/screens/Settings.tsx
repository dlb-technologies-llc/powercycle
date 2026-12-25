import { useState } from "react";
import { Platform } from "react-native";
import { pickBackup, shareBackup } from "../backup";
import { changeSettings, endCycle } from "../engine/actions";
import { activeCycle } from "../engine/query";
import { type Data, PLATES, type Settings as S } from "../engine/types";
import { askToNotify, testRestAlert } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { Button, Confirm, Notice, NumberRow, Screen, Section, WideButton } from "../ui/core";
import { ChipRow } from "../ui/training";

export function Settings({ onBack, onEnded }: { onBack: () => void; onEnded: () => void }) {
	const d = useData();
	const s = d.settings;
	const [message, setMessage] = useState<string | null>(null);
	const [incoming, setIncoming] = useState<Data | null>(null);
	const set = (x: Partial<S>) => act((y) => changeSettings(y, x));
	const attempt = (work: () => Promise<string | null>) =>
		work().then(setMessage, (e) => setMessage(e instanceof Error ? e.message : String(e)));
	const togglePlate = (p: number) => {
		const plates = s.plates.includes(p) ? s.plates.filter((x) => x !== p) : [...s.plates, p];
		if (plates.length) set({ plates });
	};
	const rest = (label: string, key: "restMain" | "restSecondary" | "restExtra") => (
		<NumberRow
			title={label}
			label={`${label} rest`}
			unit="sec"
			whole
			value={s[key]}
			step={15}
			onChange={(v) => set({ [key]: v })}
		/>
	);
	return (
		<Screen title="Settings" others={[{ label: "Back", onPress: onBack }]}>
			{message ? <Notice>{message}</Notice> : null}
			<Section title="Your gym" note="So every weight we give you can be loaded">
				<ChipRow>
					{PLATES[s.unit].map((p) => (
						<Button
							key={p}
							hug
							label={String(p)}
							kind={s.plates.includes(p) ? "selected" : "control"}
							onPress={() => togglePlate(p)}
						/>
					))}
				</ChipRow>
				<NumberRow
					title="Bar"
					label="bar weight"
					unit={s.unit}
					value={s.bar}
					step={s.unit === "lb" ? 5 : 2.5}
					onChange={(bar) => set({ bar })}
				/>
			</Section>
			<Section
				title="Rest"
				note="Around 3 minutes between heavy sets helps you keep your reps up. Lighter main sets rest a minute at most. Changes start next workout."
			>
				{rest("Main lift", "restMain")}
				{rest("Second lift", "restSecondary")}
				{rest("Extras", "restExtra")}
				{Platform.OS === "web" ? null : (
					<WideButton
						label="Test the rest alert"
						onPress={() =>
							attempt(async () => {
								if (!(await askToNotify()))
									return "Notifications are off for PowerCycle. Turn them on in your phone's settings.";
								await testRestAlert();
								return "Lock your phone now. It should go off in 15 seconds.";
							})
						}
					/>
				)}
			</Section>
			{Platform.OS === "web" ? null : (
				<Section title="Backup" note="Your training lives only on this phone. Save a copy somewhere else now and then.">
					<WideButton
						label="Save a backup"
						onPress={() =>
							attempt(async () => {
								await shareBackup(d);
								return null;
							})
						}
					/>
					{incoming ? (
						<Confirm
							label={`Replace everything with ${Object.keys(incoming.sessions).length} workouts`}
							sure="Tap again to replace what's on this phone"
							onPress={() => {
								if (act(() => incoming)) {
									clearUndo();
									setIncoming(null);
									setMessage("Backup restored.");
								}
							}}
						/>
					) : (
						<WideButton
							label="Restore a backup"
							onPress={() =>
								attempt(async () => {
									setIncoming(await pickBackup());
									return null;
								})
							}
						/>
					)}
				</Section>
			)}
			{activeCycle(d) ? (
				<Section title="Cycle">
					<Confirm
						label="End this cycle early"
						sure="Tap again to end it and set new maxes"
						onPress={() => {
							if (act(endCycle)) {
								clearUndo();
								onEnded();
							}
						}}
					/>
				</Section>
			) : null}
		</Screen>
	);
}
