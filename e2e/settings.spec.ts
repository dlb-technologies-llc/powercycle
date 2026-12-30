import app from "../app.json" with { type: "json" };
import { begin, button, expect, tap, test, weight } from "./helpers";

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

test("settings shows the version number", async ({ page }) => {
	await tap(page, "Settings");
	await expect(page.getByText(`Version ${app.expo.version}`, { exact: true })).toBeVisible();
});
