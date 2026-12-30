const { withGradleProperties, withMainActivity } = require("expo/config-plugins");

// react-native-health-connect needs Android 8 or later, and its permission screen registered before the app opens.
const IMPORT = "import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate";
const CALL = "HealthConnectPermissionDelegate.setPermissionDelegate(this)";

module.exports = (config) =>
	withGradleProperties(
		withMainActivity(config, (c) => {
			let code = c.modResults.contents;
			if (code.includes(CALL)) return c;
			const start = "super.onCreate(null)";
			if (!code.includes(start)) throw new Error("MainActivity changed, so Health Connect can't be set up.");
			code = code.replace(/^(package .*)$/m, `$1\n${IMPORT}`).replace(start, `${start}\n    ${CALL}`);
			c.modResults.contents = code;
			return c;
		}),
		(c) => {
			c.modResults = c.modResults.filter((x) => x.key !== "android.minSdkVersion");
			c.modResults.push({ type: "property", key: "android.minSdkVersion", value: "26" });
			return c;
		},
	);
