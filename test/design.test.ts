import { expect, test } from "bun:test";
import { Glob } from "bun";

const linesMatching = async (files: string, banned: RegExp, except?: string) => {
	const found: string[] = [];
	for await (const path of new Glob(files).scan("."))
		if (path !== except)
			(await Bun.file(path).text()).split("\n").forEach((line, i) => {
				if (banned.test(line)) found.push(`${path}:${i + 1} ${line.trim()}`);
			});
	return found;
};

// Screens arrange components; they never style anything. That's what keeps every button the same.
const STYLING =
	/#[0-9a-f]{3,8}\b|\brgba?\(|\b\w*style=|\b\w*className=|fontSize|fontFamily|borderRadius|backgroundColor|\b(Pressable|TextInput|StyleSheet)\b/i;
test("screens contain no styling of their own", async () => {
	expect(await linesMatching("src/screens/**/*.{ts,tsx}", STYLING)).toEqual([]);
});

// Going around src/ui, to the raw parts or the theme, is styling by another name.
const RAW_PARTS =
	/from "([^"]*components\/ui\/[^"]*|[^"]*lib\/utils|[^"]*ui\/theme|react-native-(svg|reanimated)|expo-linear-gradient)"/;
test("screens build only from src/ui", async () => {
	expect(await linesMatching("src/screens/**/*.{ts,tsx}", RAW_PARTS)).toEqual([]);
});

test("components take their colors from the theme", async () => {
	expect(await linesMatching("src/ui/**/*.{ts,tsx}", /#[0-9a-f]{3,8}\b|\brgba?\(/i, "src/ui/theme.ts")).toEqual([]);
});
