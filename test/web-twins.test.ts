import { expect, test } from "bun:test";
import { Glob, Transpiler } from "bun";

/** Fails the type check when a web twin cannot stand in for its phone version. The test below covers names in every pair. */
type StandsIn<Phone, _Web extends Phone> = Phone;
export type Twins = {
	"src/device/health-connect": StandsIn<
		typeof import("../src/device/health-connect"),
		typeof import("../src/device/health-connect.web")
	>;
	"src/device/notifications": StandsIn<
		typeof import("../src/device/notifications"),
		typeof import("../src/device/notifications.web")
	>;
	"src/device/updates": StandsIn<typeof import("../src/device/updates"), typeof import("../src/device/updates.web")>;
	"src/device/walk-tracking": StandsIn<
		typeof import("../src/device/walk-tracking"),
		typeof import("../src/device/walk-tracking.web")
	>;
	"src/storage/driver": StandsIn<typeof import("../src/storage/driver"), typeof import("../src/storage/driver.web")>;
};

const exportsOf = async (path: string) => {
	const code = await Bun.file(path).text();
	return new Transpiler({ loader: "tsx" }).scan(code).exports.sort();
};

test("every web twin exports exactly what its phone version does", async () => {
	const twins = await Array.fromAsync(new Glob("src/**/*.web.{ts,tsx}").scan("."));
	expect(twins.length).toBeGreaterThan(0);
	for (const twin of twins)
		expect({ twin, exports: await exportsOf(twin) }).toEqual({
			twin,
			exports: await exportsOf(twin.replace(".web.", ".")),
		});
});
