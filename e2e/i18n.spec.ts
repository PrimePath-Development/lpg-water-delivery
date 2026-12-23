import { expect, test, type Page } from "@playwright/test";
import en from "../src/i18n/messages/en.json";
import fil from "../src/i18n/messages/fil.json";

const heading = (page: Page) => page.getByRole("heading", { level: 1 });

test("every area starts in Filipino", async ({ page }) => {
  for (const [path, title] of [
    ["/driver", fil.driver.title],
    ["/dashboard", fil.dashboard.title],
    ["/", fil.home.title],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "fil");
    await expect(heading(page)).toHaveText(title);
  }
});

test("a chosen language sticks on every page, and the URL stays clean", async ({ page }) => {
  await page.goto("/driver");
  await page.getByRole("button", { name: en.languages.en }).click();

  await expect(heading(page)).toHaveText(en.driver.title);
  await expect(page).toHaveURL("/driver");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.goto("/dashboard");
  await expect(heading(page)).toHaveText(en.dashboard.title);

  await page.getByRole("button", { name: fil.languages.fil }).click();
  await expect(heading(page)).toHaveText(fil.dashboard.title);
});

test("a language typed in the URL is saved and dropped from the URL", async ({ page }) => {
  await page.goto("/en/dashboard");
  await expect(page).toHaveURL("/dashboard");
  await expect(heading(page)).toHaveText(en.dashboard.title);

  await page.goto("/driver");
  await expect(heading(page)).toHaveText(en.driver.title);
});

test("the order page is served at the station's own address", async ({ page }) => {
  const response = await page.goto("/aqua-ni-juan");
  expect(response?.status()).toBe(200);
  await expect(heading(page)).toHaveText(fil.order.title);
});

test("an unknown address shows the translated not-found page", async ({ page }) => {
  const response = await page.goto("/no/such/page");
  expect(response?.status()).toBe(404);
  await expect(heading(page)).toHaveText(fil.notFound.title);
});

test.describe("before JavaScript has loaded, as on a slow phone", () => {
  test.use({ javaScriptEnabled: false });

  test("the language switch still works and returns to the same page", async ({ page }) => {
    await page.goto("/driver");
    await page.getByRole("button", { name: en.languages.en }).click();

    await expect(page).toHaveURL("/driver");
    await expect(heading(page)).toHaveText(en.driver.title);
  });
});
