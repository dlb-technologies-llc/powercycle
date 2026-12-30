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
