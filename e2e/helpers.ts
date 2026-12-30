import { test as base, type Page } from "@playwright/test";

export { expect } from "@playwright/test";

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
/** Quick, but slower than a double tap. */
export const tap = async (page: Page, name: string | RegExp) => {
	await page.waitForTimeout(260);
	await button(page, name).click();
};
export const weight = (page: Page) => page.getByLabel("weight", { exact: true });
export const reps = (page: Page) => page.getByLabel("reps", { exact: true });
export const begin = (page: Page) => tap(page, "Start workout");

/** Every test starts at home with a new cycle, built from a 315 lb squat. */
export const test = base.extend({
	page: async ({ page }, use) => {
		page.on("pageerror", (error) => {
			throw error;
		});
		await page.goto("/");
		await tap(page, "Set up my cycle");
		await page.getByLabel("Squat max", { exact: true }).fill("315");
		await tap(page, "Build my cycle");
		await use(page);
	},
});
