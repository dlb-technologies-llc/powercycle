import { begin, button, expect, tap, test, weight } from "./helpers";

test("four maxes build the whole cycle", async ({ page }) => {
	for (const top of ["270", "285", "300", "220"])
		await expect(page.getByText(top, { exact: true }).first()).toBeAttached();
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
