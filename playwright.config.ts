import { defineConfig } from "@playwright/test";

// Runs against the exported web build, which shares every screen with the phone app.
export default defineConfig({
	testDir: "e2e",
	fullyParallel: true,
	timeout: 25_000,
	use: {
		baseURL: "http://127.0.0.1:4173",
		viewport: { width: 360, height: 740 },
		hasTouch: true,
		actionTimeout: 4_000,
	},
	webServer: { command: "bun e2e/serve.ts", url: "http://127.0.0.1:4173", reuseExistingServer: false },
});
