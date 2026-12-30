import { begin, button, expect, reps, tap, test, weight } from "./helpers";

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

test("looking back at a finished lift offers only the way back", async ({ page }) => {
	await begin(page);
	await tap(page, "Done");
	await tap(page, "Skip the rest and go to Pause squat");
	await tap(page, "Start next set");
	await page.getByRole("tab", { name: "Squat", exact: true }).click();
	await expect(page.getByRole("heading", { name: "Squat", exact: true }).last()).toBeVisible();
	for (const name of ["Done", "Skip set", "Undo", "Skip the rest and finish"])
		await expect(button(page, name)).toHaveCount(0);
	await tap(page, "Set 1, 140 × 10. Edit"); // a finished set can still be fixed
	await reps(page).fill("9");
	await tap(page, "Close");
	await tap(page, "Back to pause squat, set 1");
	await expect(page.getByRole("heading", { name: "190 lb × 6–10" })).toBeVisible();
	await expect(button(page, "Done")).toBeVisible();
});

test("picking another lift while resting keeps the clock and shows only that lift", async ({ page }) => {
	await begin(page);
	await tap(page, "Done");
	await page.getByRole("tab", { name: "Pause squat" }).click();
	await expect(page.getByRole("timer")).toBeVisible();
	await expect(page.getByText("Up next: pause squat, RPE 7–8")).toBeVisible();
	await expect(weight(page)).toHaveCount(0);
	await page.getByRole("tab", { name: "Squat", exact: true }).click();
	await expect(page.getByText("You did set 1")).toBeVisible();
	await expect(page.getByText("Up next: set 2")).toBeVisible();
});

test("the time left shows before you start and shrinks as you go", async ({ page }) => {
	await expect(page.getByText("About 25 min. Squat alone: 15.")).toBeVisible();
	await tap(page, "Change exercises");
	await page.getByRole("checkbox", { name: "Leg extension" }).click();
	await tap(page, "Back");
	await expect(page.getByText("About 35 min. Main and second lift: 25.")).toBeVisible();
	await begin(page);
	await expect(page.getByText("Round 1, about 35 min left")).toBeVisible();
	await tap(page, "Skip the rest and go to Pause squat");
	await tap(page, "Skip the rest and go to Leg extension");
	await expect(page.getByText("Round 1, about 5 min left")).toBeVisible();
	await tap(page, "Skip set");
	await tap(page, "Skip set");
	await expect(page.getByText("Round 1", { exact: true })).toBeVisible();
});

test("the summary compares a lift with the last time, and stays quiet the first time", async ({ page }) => {
	const squatFor = async (count: string) => {
		await begin(page);
		for (let i = 0; i < 5; i++) await tap(page, "Skip set");
		await tap(page, "Done");
		await reps(page).fill(count);
		await tap(page, "Skip the rest and finish");
		await expect(page.getByText("Workout done")).toBeVisible();
	};
	await squatFor("5");
	await expect(page.getByText(/^Estimated max/)).toHaveCount(0);
	await tap(page, "Finish workout");
	for (let i = 0; i < 3; i++) await tap(page, "Skip this workout");
	await squatFor("5");
	await expect(page.getByText(/^Estimated max 335 lb$/)).toBeVisible();
	await expect(page.getByText(/^Your best yet\. The estimate was 315 on /)).toBeVisible();
});
