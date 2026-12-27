import { expect, type Page, test } from "@playwright/test";
import app from "../app.json" with { type: "json" };

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
/** Quick, but slower than a double tap. */
const tap = async (page: Page, name: string | RegExp) => {
	await page.waitForTimeout(260);
	await button(page, name).click();
};
const weight = (page: Page) => page.getByLabel("weight", { exact: true });
const reps = (page: Page) => page.getByLabel("reps", { exact: true });

test.beforeEach(async ({ page }) => {
	page.on("pageerror", (e) => {
		throw e;
	});
	await page.goto("/");
	await tap(page, "Set up my cycle");
	await page.getByLabel("Squat max", { exact: true }).fill("315");
	await tap(page, "Build my cycle");
});
const begin = (page: Page) => tap(page, "Start workout");

test("four maxes build the whole cycle", async ({ page }) => {
	for (const top of ["270", "285", "300", "220"])
		await expect(page.getByText(top, { exact: true }).first()).toBeAttached();
});

test("lifting has nothing to choose; resting corrects the set you just did", async ({ page }) => {
	await begin(page);
	await expect(page.getByRole("heading", { name: "140 lb × 10" })).toBeVisible();
	await expect(weight(page)).toHaveCount(0);
	await tap(page, "Done");
	await expect(weight(page)).toHaveValue("140");
	await expect(page.getByRole("timer")).toHaveText(/0:5\d|1:00/);
	await reps(page).fill("8");
	await expect(button(page, "Set 1, 140 × 8. Edit")).toBeVisible();
	await expect(page.getByText("Up next: set 2")).toBeVisible();
	await tap(page, "Start next set");
	await expect(page.getByRole("heading", { name: "175 lb × 5" })).toBeVisible();
});

test("typing a number replaces it, digit by digit", async ({ page }) => {
	await begin(page);
	await tap(page, "Done");
	await weight(page).click();
	await page.keyboard.type("185", { delay: 60 });
	await expect(button(page, "Set 1, 185 × 10. Edit")).toBeVisible();
	await weight(page).click();
	await reps(page).click(); // left empty, so nothing changes
	await expect(button(page, "Set 1, 185 × 10. Edit")).toBeVisible();
});

test("choose the second lift and an accessory, skip through, and find it in history", async ({ page }) => {
	await tap(page, "Change exercises");
	await page.getByRole("radio", { name: "Front squat" }).click();
	await page.getByRole("checkbox", { name: "Leg extension" }).click();
	await begin(page);
	await tap(page, "Done");
	await tap(page, "Skip the rest and go to Front squat");
	await tap(page, "Start next set");
	await tap(page, "Done");
	await tap(page, "Skip the rest and go to Leg extension");
	await tap(page, "Skip the rest and finish");
	await expect(page.getByText("Workout done")).toBeVisible();
	await tap(page, "Finish workout");
	await expect(page.getByRole("heading", { name: "Bench press" })).toBeVisible();
	await tap(page, "History");
	await page.getByText("Round 1, best 140 lb × 10, 2 sets").click();
	await expect(page.getByText("Front squat")).toBeVisible();
});

test("undo a skip", async ({ page }) => {
	await begin(page);
	await tap(page, "Skip set");
	await expect(page.getByRole("heading", { name: "175 lb × 5" })).toBeVisible();
	await tap(page, "Undo");
	await expect(page.getByRole("heading", { name: "140 lb × 10" })).toBeVisible();
});

test("reopening goes back to the same place with rest still counting", async ({ page }) => {
	await begin(page);
	await tap(page, "Done");
	await page.reload();
	await expect(weight(page)).toHaveValue("140");
	await expect(page.getByRole("timer")).toHaveText(/0:\d\d/);
});

test("leave for a meeting and come back to the next set, not a running timer", async ({ page }) => {
	await page.clock.install();
	await begin(page);
	await page.clock.runFor(1000);
	await button(page, "Done").click();
	await expect(page.getByRole("timer")).toBeVisible();
	await page.clock.fastForward("01:00:00");
	await page.reload();
	await expect(page.getByRole("heading", { name: "175 lb × 5" })).toBeVisible();
	await expect(page.getByRole("timer")).toHaveCount(0);
	await expect(button(page, "Set 1, 140 × 10. Edit")).toBeVisible();
});

test("on a small phone nothing is cut off and the main button stays put", async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await begin(page);
	const before = await button(page, "Done").boundingBox();
	await tap(page, "Done");
	expect(await button(page, "Start next set").boundingBox()).toEqual(before);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
	await expect(weight(page)).toBeInViewport({ ratio: 1 });
});

test("rest runs until you start the next set, and quick taps always count", async ({ page }) => {
	await page.clock.install();
	await begin(page);
	await page.clock.runFor(300);
	await button(page, "Done").click();
	await page.clock.runFor(75_000);
	await expect(page.getByRole("timer")).toHaveText(/\+0:1\d/);
	await expect(button(page, "Start next set")).toBeVisible();
	for (const name of ["Start next set", "Done", "Start next set", "Done"]) {
		await button(page, name).click();
		await page.clock.runFor(300);
	}
	await expect(button(page, /^Set 3, \d+ × 5\. Edit$/)).toBeVisible();
});

test("pick an RPE, and it's kept with the set", async ({ page }) => {
	await begin(page);
	await tap(page, "Skip the rest and go to Pause squat");
	await tap(page, "Done");
	await expect(page.getByText("Target 7–8")).toBeVisible();
	const eight = page.getByRole("radio", { name: "RPE 8" });
	await eight.click();
	await expect(eight).toBeChecked();
	await expect(weight(page)).toHaveValue("190");
	await tap(page, "Skip the rest and finish");
	await expect(page.getByText("RPE 8", { exact: true })).toBeVisible();
});

test("the test profile never touches your own training", async ({ page }) => {
	await begin(page);
	await tap(page, "Done");
	await tap(page, "Home");
	await tap(page, "Settings");
	await tap(page, "Open the test profile");
	const back = button(page, "Back to my training");
	await expect(back).toBeVisible();
	await begin(page);
	await expect(back).toBeVisible();
	await tap(page, "Done");
	await page.reload(); // still in the test profile, still saying so
	await expect(back).toBeVisible();
	await tap(page, "Home");
	await tap(page, "Settings");
	await tap(page, "Delete everything");
	await tap(page, "Tap again to delete it all for good");
	await expect(page.getByText("No cycle yet")).toBeVisible();
	await back.click();
	await expect(back).toHaveCount(0);
	await expect(page.getByText("You did set 1")).toBeVisible(); // right back in your own workout
	await expect(weight(page)).toHaveValue("140");
});

test("on a wide screen, like an open foldable, the app stays a readable width", async ({ page }) => {
	await page.setViewportSize({ width: 850, height: 900 });
	const box = await button(page, "Start workout").boundingBox();
	expect(box?.width).toBeLessThanOrEqual(520);
	expect(box?.x).toBeGreaterThan(150);
});

test("don't know your maxes? the first week finds them", async ({ page }) => {
	await tap(page, "Settings");
	await tap(page, "Delete everything");
	await tap(page, "Tap again to delete it all for good");
	await tap(page, "Set up my cycle");
	await tap(page, "Find my maxes first");
	for (const lift of ["Squat", "Bench press", "Deadlift", "Overhead press"]) {
		await expect(page.getByRole("heading", { name: lift, exact: true }).first()).toBeVisible();
		await begin(page);
		await tap(page, "Done");
		await tap(page, "Start next set");
		await weight(page).fill("185");
		await tap(page, "Done");
		await page.getByRole("radio", { name: "RPE 8" }).click();
		await expect(page.getByText(/^Estimated max \d+ lb$/)).toBeVisible();
		await tap(page, "That's my top set");
		await tap(page, "Skip the rest and finish");
		await tap(page, "Finish workout");
	}
	await tap(page, "See my maxes");
	await expect(page.getByLabel("Squat max", { exact: true })).toHaveValue("230"); // 185 x (1 + 7/30) = 228, 5 reps at RPE 8
	await tap(page, "Build my cycle");
	await expect(page.getByText(/from your 230 lb max/)).toBeVisible();
});

test("a walk: start, pause, finish, and find it in history", async ({ page, context }) => {
	await context.grantPermissions(["geolocation"]);
	const move = (meters: number) =>
		context.setGeolocation({ latitude: 40.78 + meters / 111_195, longitude: -73.96, accuracy: 5 });
	await move(0);
	await tap(page, "Start a walk");
	const map = page.getByLabel("Map of your walk");
	// A location from before the start is stale, so it waits for a fresh one.
	await expect(page.getByText(/Finding where you are/)).toBeVisible();
	await move(1);
	await expect(map).toBeVisible();
	for (const m of [11, 21, 31, 41]) {
		await page.waitForTimeout(1700);
		await move(m);
	}
	await expect(page.getByText("0.02", { exact: true })).toBeVisible();
	// Leaving and coming back doesn't stop it.
	await tap(page, "Back");
	await tap(page, "Walk, 0.02 mi");
	await tap(page, "Pause");
	await move(500);
	await page.waitForTimeout(400);
	await expect(page.getByText("0.02", { exact: true })).toBeVisible();
	await tap(page, "Finish walk");
	await expect(page.getByRole("heading", { name: "Walk done" })).toBeVisible();
	await tap(page, "Keep walking"); // finished by accident
	await expect(button(page, "Pause")).toBeVisible();
	await tap(page, "Finish walk");
	await tap(page, "Done");
	await tap(page, "History");
	await page.getByRole("button", { name: /Walk.*0\.02 mi in/ }).click();
	await expect(map).toBeVisible();
	await tap(page, "Delete walk");
	await tap(page, "Tap again to delete it for good");
	await expect(page.getByText("Finished workouts and walks show up here.")).toBeVisible();
});

test("without a cycle, home still reaches everything, and your exercise picks survive going back", async ({ page }) => {
	await tap(page, "Change exercises");
	await page.getByRole("radio", { name: "Box squat" }).click();
	await tap(page, "Back");
	await expect(page.getByText("Box squat")).toBeVisible();
	await tap(page, "Settings");
	await tap(page, "Delete everything");
	await tap(page, "Tap again to delete it all for good");
	await expect(button(page, "Start a walk")).toBeVisible();
	await tap(page, "History");
	await tap(page, "Back");
	await tap(page, "Settings");
	await expect(button(page, "End this cycle early")).toHaveCount(0);
	await tap(page, "Back");
	await tap(page, "Set up my cycle");
	await tap(page, "Back");
	await expect(button(page, "Set up my cycle")).toBeVisible();
});

test("settings shows the version number", async ({ page }) => {
	await tap(page, "Settings");
	await expect(page.getByText(`Version ${app.expo.version}`, { exact: true })).toBeVisible();
});
