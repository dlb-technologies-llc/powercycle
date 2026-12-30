import { button, expect, tap, test } from "./helpers";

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
