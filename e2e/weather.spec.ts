import { expect, test, type Page } from "@playwright/test";
import search from "./fixtures/open-meteo-search.json";
import forecast from "./fixtures/open-meteo-forecast.json";

// Open-Meteo is mocked: the tests must not depend on the network or the weather.
const activePage = (page: Page) => page.locator('[aria-hidden="false"]');

async function mockOpenMeteo(page: Page) {
  const calls: string[] = [];
  await page.route("https://geocoding-api.open-meteo.com/**", (route) => {
    calls.push(route.request().url());
    return route.fulfill({ json: search });
  });
  await page.route("https://api.open-meteo.com/**", (route) => {
    calls.push(route.request().url());
    return route.fulfill({ json: forecast });
  });
  return calls;
}

test("search a place, pick a result, see the forecast; the place is remembered", async ({ page }) => {
  const calls = await mockOpenMeteo(page);
  await page.goto("/#weather");
  const tool = activePage(page);
  await expect(tool.getByText("Ort suchen oder")).toBeVisible();
  expect(calls).toEqual([]); // nothing is fetched before the user asks

  await tool.getByLabel("Ort suchen").fill("Freiburg");
  await tool.getByRole("button", { name: "Suchen" }).click();
  await tool.getByRole("button", { name: /Freiburg im Breisgau/ }).click();

  const report = tool.getByRole("region", { name: "Wetter für Freiburg im Breisgau" });
  await expect(report).toContainText("5 °C");
  await expect(report).toContainText("Teilweise bewölkt");
  const days = report.getByRole("listitem");
  await expect(days).toHaveCount(7);
  await expect(days.first()).toContainText("Heute");
  await expect(days.nth(1)).toContainText("Morgen");
  await expect(days.nth(2)).toContainText("Mo 07.12.");
  expect(new URL(calls.at(-1)!).searchParams.get("latitude")).toBe("47.9959");

  await page.reload();
  await expect(activePage(page).getByRole("region", { name: "Wetter für Freiburg im Breisgau" })).toBeVisible();
});

test("network errors are shown instead of crashing", async ({ page }) => {
  await page.route("https://geocoding-api.open-meteo.com/**", (route) => route.abort());
  await page.goto("/#weather");
  const tool = activePage(page);
  await tool.getByLabel("Ort suchen").fill("Irgendwo");
  await tool.getByRole("button", { name: "Suchen" }).click();
  await expect(tool.getByRole("alert")).toContainText("Ortssuche fehlgeschlagen");
});
