import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Data } from "../engine/types";

const FORMAT = 1;
const stamp = () => {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export async function shareBackup(data: Data) {
	const file = new File(Paths.cache, `powercycle-${stamp()}.json`);
	file.create({ overwrite: true });
	file.write(JSON.stringify({ app: "powercycle", format: FORMAT, data }));
	await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: "Save your backup" });
}

/** Returns null if you cancel. Throws a readable message if the file is no good. */
export async function pickBackup(): Promise<Data | null> {
	const picked = await DocumentPicker.getDocumentAsync({
		type: ["application/json", "*/*"],
		copyToCacheDirectory: true,
	});
	const uri = picked.assets?.[0]?.uri;
	if (picked.canceled || !uri) return null;
	return parseBackup(await new File(uri).text());
}

export function parseBackup(text: string): Data {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new Error("That file isn't a PowerCycle backup.");
	}
	if (typeof raw !== "object" || raw === null || !("app" in raw) || raw.app !== "powercycle" || !("data" in raw))
		throw new Error("That file isn't a PowerCycle backup.");
	if (!("format" in raw) || raw.format !== FORMAT)
		throw new Error("That backup is from a different version. Update the app and try again.");
	const parsed = Data.safeParse(raw.data);
	if (!parsed.success) throw new Error("That backup is damaged, so nothing was changed.");
	return parsed.data;
}
