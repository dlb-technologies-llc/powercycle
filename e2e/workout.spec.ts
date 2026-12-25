import { expect, type Page, test } from "@playwright/test";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
/** Buttons that log ignore bounces, so wait like a person would. */
const tap = async (page: Page, name: string | RegExp) => {
	if (["Done", "Start next set"].includes(String(name)) || /Skip/.test(String(name))) await page.waitForTimeout(950);
	await button(page, name).click();
};
const weight = (page: Page) => page.getByLabel("weight", { exact: true });
const reps = (page: Page) => page.getByLabel("reps", { exact: true });

test.beforeEach(async ({ page }) => {
	page.on("pageerror", (e) => {
		throw e;
	});
	await page.goto("/");
	await page.getByLabel("Squat max", { exact: true }).fill("315");
	await tap(page, "Build my cycle");
});
const begin = (page: Page) => tap(page, "Start");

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
	await expect(page.getByText("Up next, set 2")).toBeVisible();
	await tap(page, "Start next set");
	await expect(page.getByRole("heading", { name: "175 lb × 5" })).toBeVisible();
	await expect(button(page, "Set 1, 140 × 8. Edit")).toContainText("0:0");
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
	await page.getByRole("radio", { name: "Front squat" }).click();
	await page.getByRole("checkbox", { name: "Leg extension" }).click();
	await begin(page);
	await tap(page, "Done");
	await tap(page, "Skip the rest and go to Front squat");
	await tap(page, "Start next set");
	await tap(page, "Done");
	await tap(page, "Skip the rest and go to Leg extension");
	await tap(page, "Skip the rest and finish");
	await expect(page.getByText("2 sets done")).toBeVisible();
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

test("on a small phone nothing is cut off and the main button stays put", async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await begin(page);
	const before = await button(page, "Done").boundingBox();
	await tap(page, "Done");
	expect(await button(page, "Start next set").boundingBox()).toEqual(before);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
	await expect(weight(page)).toBeInViewport({ ratio: 1 });
});
