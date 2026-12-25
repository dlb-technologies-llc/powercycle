import { expect, test } from "bun:test";
import { Glob } from "bun";

// Screens arrange components; they never style anything. That's what keeps every button the same.
const BANNED =
	/#[0-9a-f]{3,8}\b|\bstyle=|\bclassName=|fontSize|fontFamily|borderRadius|backgroundColor|\b(Pressable|TextInput|StyleSheet)\b/i;

test("screens contain no styling of their own", async () => {
	const found: string[] = [];
	for await (const path of new Glob("src/screens/*.tsx").scan("."))
		(await Bun.file(path).text()).split("\n").forEach((line, i) => {
			if (BANNED.test(line)) found.push(`${path}:${i + 1} ${line.trim()}`);
		});
	expect(found).toEqual([]);
});
