import { begin, button, expect, tap, test, weight } from "./helpers";

test("on a small phone nothing is cut off and the main button stays put", async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await begin(page);
	const before = await button(page, "Done").boundingBox();
	await tap(page, "Done");
	expect(await button(page, "Start next set").boundingBox()).toEqual(before);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
	await expect(weight(page)).toBeInViewport({ ratio: 1 });
});

test("on a wide screen, like an open foldable, the app stays a readable width", async ({ page }) => {
	await page.setViewportSize({ width: 850, height: 900 });
	const box = await button(page, "Start workout").boundingBox();
	expect(box?.width).toBeLessThanOrEqual(520);
	expect(box?.x).toBeGreaterThan(150);
});

test("a weight with a decimal fits when fixing a set, on a narrow phone", async ({ page }) => {
	await begin(page);
	await tap(page, "Done");
	await weight(page).fill("142.5");
	await tap(page, "Set 1, 142.5 × 10. Edit");
	const inSheet = page.getByRole("dialog").getByLabel("weight", { exact: true });
	await expect(inSheet).toHaveValue("142.5");
	expect(await inSheet.evaluate((input) => input.scrollWidth - input.clientWidth)).toBe(0);
});

test("typing another exercise looks like the rest of the app", async ({ page }) => {
	await begin(page);
	await tap(page, "Skip the rest and go to Pause squat");
	await tap(page, "Swap exercise");
	const field = page.getByLabel("Another exercise");
	await expect(field).toHaveCSS("font-family", /Geist/);
	expect((await field.boundingBox())?.height).toBe(48);
});
