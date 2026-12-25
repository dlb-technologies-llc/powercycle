import { expect, type Page, test } from "@playwright/test";

const tap = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true }).click();
/** Done ignores bounces, so wait like a person would. */
const done = async (page: Page) => {
	await page.waitForTimeout(950);
	await tap(page, "Done");
};
const weight = (page: Page) => page.getByLabel("weight", { exact: true });
const reps = (page: Page) => page.getByLabel("reps", { exact: true });

test.beforeEach(async ({ page }, info) => {
	page.on("pageerror", (e) => {
		throw e;
	});
	await page.goto("/");
	await page.getByLabel("Squat weight", { exact: true }).fill("315");
	await page.screenshot({ path: info.outputPath("setup.png") });
	await tap(page, "Start cycle");
	await page.screenshot({ path: info.outputPath("start.png") });
	await tap(page, "Start");
});

test("a set takes one tap, and the next one is ready", async ({ page }, info) => {
	await expect(weight(page)).toHaveValue("140");
	await expect(reps(page)).toHaveValue("10");
	await page.screenshot({ path: info.outputPath("lift.png") });
	await done(page);
	await expect(weight(page)).toHaveValue("175");
	await expect(page.getByRole("timer")).toHaveText(/0:5\d|1:00/);
	await expect(page.getByText("Take off 2.5, add 10, 10 per side")).toBeVisible();
	await page.screenshot({ path: info.outputPath("rest.png") });
});

test("skip to the second lift, change the weight once, finish, and find it in history", async ({ page }, info) => {
	await done(page);
	await tap(page, /^Skip the rest and go to/);
	await expect(page.getByRole("tab", { name: "Pause squat" })).toHaveAttribute("aria-selected", "true");
	await weight(page).fill("155");
	await reps(page).fill("8");
	await page.screenshot({ path: info.outputPath("second.png") });
	await done(page);
	await expect(weight(page)).toHaveValue("155");
	await expect(reps(page)).toHaveValue("8");
	await tap(page, "Skip the rest and finish");
	await expect(page.getByText("2 sets done")).toBeVisible();
	await page.screenshot({ path: info.outputPath("summary.png") });
	await tap(page, "Finish workout");
	await expect(page.getByText("Bench press", { exact: true })).toBeVisible();
	await page.screenshot({ path: info.outputPath("home.png") });
	await tap(page, "History");
	await page.getByText("Round 1, best 140 lb × 10, 2 sets").click();
	await expect(page.getByText("155 × 8")).toBeVisible();
	await page.screenshot({ path: info.outputPath("history.png") });
});

test("undo a skip, and fix the last set", async ({ page }) => {
	await done(page);
	await tap(page, "Skip set");
	await expect(weight(page)).toHaveValue("205");
	await tap(page, "Undo");
	await expect(weight(page)).toHaveValue("175");
	await page.getByText("Fix", { exact: true }).click();
	const sheet = page.getByRole("dialog");
	await sheet.getByLabel("reps", { exact: true }).fill("7");
	await sheet.getByRole("button", { name: "Close" }).last().click();
	await expect(page.getByText(/140 × 7/)).toBeVisible();
	await expect(reps(page)).toHaveValue("5");
});

test("reopening goes back to the same set with rest still counting", async ({ page }) => {
	await done(page);
	await page.reload();
	await expect(weight(page)).toHaveValue("175");
	await expect(page.getByRole("timer")).toHaveText(/0:\d\d/);
});

test("nothing is cut off on a small phone, and the big button never moves", async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	const button = page.getByRole("button", { name: "Done", exact: true });
	const before = await button.boundingBox();
	await done(page);
	expect(await button.boundingBox()).toEqual(before);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
	for (const name of ["Undo", "Skip set", "Done"])
		await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
});

test("swap the second lift and add an extra", async ({ page }) => {
	await page.getByRole("tab", { name: "Pause squat" }).click();
	await tap(page, "Swap lift");
	await tap(page, "Box squat");
	await done(page);
	await tap(page, "Skip the rest and go to Squat");
	await tap(page, "Skip the rest and finish");
	await tap(page, "Add leg extension");
	await expect(page.getByRole("tab", { name: "Leg extension" })).toHaveAttribute("aria-selected", "true");
});
