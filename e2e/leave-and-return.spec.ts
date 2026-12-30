import { begin, button, expect, tap, test, weight } from "./helpers";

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
