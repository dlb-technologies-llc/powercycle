import { useState } from "react";
import { Platform, View } from "react-native";
import { pickBackup, shareBackup } from "../backup";
import { changeSettings, endCycle } from "../engine/actions";
import { activeCycle } from "../engine/query";
import { type Data, PLATES, type Settings as S } from "../engine/types";
import { askToNotify, testRestAlert } from "../rest-alert";
import { act, clearUndo, useData } from "../store";
import { Btn, C, Confirm, Num, Tx } from "../ui/kit";
import { Page } from "../ui/Page";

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
		<View>
			<Tx>{label}</Tx>
			<Num label={`${label} rest`} unit="seconds" whole value={s[key]} step={15} onChange={(v) => set({ [key]: v })} />
		</View>
	);
	return (
		<Page title="Settings" onBack={onBack}>
			{message ? (
				<Tx bold style={{ backgroundColor: C.yellow, padding: 12, borderRadius: 10 }}>
					{message}
				</Tx>
			) : null}
			<Tx bold size={20} heading>
				Your plates
			</Tx>
			<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
				{PLATES[s.unit].map((p) => (
					<Btn
						key={p}
						label={String(p)}
						on={s.plates.includes(p)}
						onPress={() => togglePlate(p)}
						style={{ minWidth: 64 }}
					/>
				))}
			</View>
			<View>
				<Tx>Bar weight</Tx>
				<Num
					label="bar weight"
					unit={s.unit}
					value={s.bar}
					step={s.unit === "lb" ? 5 : 2.5}
					onChange={(bar) => set({ bar })}
				/>
			</View>
			<Tx bold size={20} heading>
				Rest
			</Tx>
			<Tx soft>Applies from your next workout. Light main sets rest for a minute at most.</Tx>
			{rest("Main lift", "restMain")}
			{rest("Second lift", "restSecondary")}
			{rest("Extras", "restExtra")}
			{Platform.OS === "web" ? null : (
				<>
					<Btn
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
					<Tx bold size={20} heading>
						Backup
					</Tx>
					<Tx soft>Everything lives on this phone. Save a copy somewhere else now and then.</Tx>
					<Btn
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
						<Btn
							label="Restore a backup"
							onPress={() =>
								attempt(async () => {
									setIncoming(await pickBackup());
									return null;
								})
							}
						/>
					)}
				</>
			)}
			{activeCycle(d) ? (
				<>
					<Tx bold size={20} heading>
						Cycle
					</Tx>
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
				</>
			) : null}
		</Page>
	);
}
