import { test as plainTest } from "@playwright/test";
import { button, expect, tap, test } from "./helpers";

plainTest("progress shows each lift's estimated max, the sets behind it, and time each week", async ({ page }) => {
	await page.goto("/?sample");
	await tap(page, "Progress");
	for (const lift of ["Squat", "Bench press", "Deadlift", "Overhead press"])
		await expect(page.getByRole("button", { name: new RegExp(`^${lift} \\d+ lb Up \\d+ lb since`) })).toBeVisible();
	await page.getByRole("button", { name: /^Squat/ }).click();
	await expect(page.getByRole("img", { name: /^Squat, estimated max, from \d+ lb on .* to \d+ lb on/ })).toBeVisible();
	await expect(page.getByText("Best sets")).toBeVisible();
	// A tap on the line says which set an estimate came from.
	const points = page.getByRole("button", { name: /\d+ lb, from \d+ lb × \d/ });
	await expect(points.last()).toHaveAttribute("aria-pressed", "true");
	const spoken = await points.first().getAttribute("aria-label");
	await points.first().click();
	await expect(points.first()).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByText(`From ${spoken?.split(", from ")[1]}`)).toBeVisible();
	// And on a week, how it was spent.
	await expect(page.getByText("This week so far")).toBeVisible();
	const weeks = page.getByRole("button", { name: /^Week of/ });
	await expect(weeks).toHaveCount(7);
	const week = (await weeks.first().getAttribute("aria-label"))?.split(",")[0] ?? "";
	await weeks.first().click();
	await expect(page.getByText(week, { exact: true })).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
	await tap(page, "Back");
	await expect(button(page, "Progress")).toBeVisible();
});

test("progress with nothing recorded says what will be there", async ({ page }) => {
	await tap(page, "Progress");
	await expect(page.getByText("No estimated maxes yet")).toBeVisible();
	await expect(page.getByText("No time recorded yet")).toBeVisible();
	await expect(page.getByRole("img", { name: /estimated max/ })).toHaveCount(0);
});

plainTest("an hour-long time isn't cut off in history", async ({ page }) => {
	await page.goto("/?sample");
	await tap(page, "History");
	for (const entry of [/^Walk.*mi in/, /^Ride.*Peloton/]) {
		await page.getByRole("button", { name: entry }).first().click();
		const time = page.getByText(/^\d+:\d\d(:\d\d)?$/).first();
		await expect(time).toBeVisible();
		expect(await time.evaluate((text) => text.scrollWidth <= text.clientWidth)).toBe(true);
	}
});
