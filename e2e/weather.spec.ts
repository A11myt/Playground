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
  const days = report.getByRole("list", { name: "7-Tage-Vorhersage" }).getByRole("listitem");
  await expect(days).toHaveCount(7);
  await expect(days.first()).toContainText("Heute");
  await expect(days.nth(1)).toContainText("Morgen");
  await expect(days.nth(2)).toContainText("Mo 07.12.");
  expect(new URL(calls.at(-1)!).searchParams.get("latitude")).toBe("47.9959");

  // Hourly strip starts at the current hour of the place (fixture: 09:00).
  const hours = report.getByRole("list", { name: "Nächste 24 Stunden" }).getByRole("listitem");
  await expect(hours).toHaveCount(24);
  await expect(hours.first()).toContainText("Jetzt");
  await expect(hours.nth(1)).toContainText("10 Uhr");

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

test("°C/°F toggle converts everything without refetching and is remembered", async ({ page }) => {
  const calls = await mockOpenMeteo(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "weather.place",
      JSON.stringify({ name: "Freiburg im Breisgau", detail: "", latitude: 47.9959, longitude: 7.85222 })
    )
  );
  await page.goto("/#weather");
  const report = activePage(page).getByRole("region", { name: "Wetter für Freiburg im Breisgau" });
  await expect(report).toContainText("5 °C");
  const fetched = calls.length;

  await report.getByRole("button", { name: "In Fahrenheit anzeigen" }).click();
  await expect(report).toContainText("40 °F"); // 4.6 °C
  await expect(report).toContainText("gefühlt 34 °"); // 1.2 °C
  const today = report.getByRole("list", { name: "7-Tage-Vorhersage" }).getByRole("listitem").first();
  await expect(today).toContainText("43° / 31°"); // 6.1 / -0.4 °C
  expect(calls.length).toBe(fetched);

  await page.reload();
  const again = activePage(page).getByRole("region", { name: "Wetter für Freiburg im Breisgau" });
  await expect(again).toContainText("40 °F");
  await again.getByRole("button", { name: "In Celsius anzeigen" }).click();
  await expect(again).toContainText("5 °C");
});

test("saved places: ☆ remembers a place, the chip switches back to it, ★ removes it", async ({ page }) => {
  const calls = await mockOpenMeteo(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return; // only on the first load, reloads keep what the test did
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem(
      "weather.place",
      JSON.stringify({ name: "Freiburg im Breisgau", detail: "", latitude: 47.9959, longitude: 7.85222 })
    );
    localStorage.setItem(
      "weather.favorites",
      JSON.stringify([{ name: "Berlin", detail: "Deutschland", latitude: 52.52437, longitude: 13.41053 }])
    );
  });
  await page.goto("/#weather");
  const tool = activePage(page);
  const chips = tool.getByRole("list", { name: "Gemerkte Orte" }).getByRole("button");
  await expect(chips).toHaveText(["Berlin"]);

  const report = tool.getByRole("region", { name: "Wetter für Freiburg im Breisgau" });
  await report.getByRole("button", { name: "Freiburg im Breisgau merken" }).click();
  await expect(chips).toHaveText(["Berlin", "Freiburg im Breisgau"]);
  await expect(chips.nth(1)).toHaveAttribute("aria-current", "true");

  await chips.first().click();
  await expect(tool.getByRole("region", { name: "Wetter für Berlin" })).toBeVisible();
  expect(new URL(calls.at(-1)!).searchParams.get("latitude")).toBe("52.5244");
  await expect(chips.first()).toHaveAttribute("aria-current", "true");

  await page.reload();
  const again = activePage(page);
  const berlin = again.getByRole("region", { name: "Wetter für Berlin" });
  await expect(berlin).toBeVisible();
  await berlin.getByRole("button", { name: "Berlin nicht mehr merken" }).click();
  await expect(again.getByRole("list", { name: "Gemerkte Orte" }).getByRole("button")).toHaveText(["Freiburg im Breisgau"]);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem("weather.favorites")))!)).toHaveLength(1);
});

test("a remembered place can be opened from the command palette", async ({ page, isMobile }) => {
  test.skip(isMobile, "palette opening on touch is covered in palette.spec.ts");
  const calls = await mockOpenMeteo(page);
  await page.addInitScript(() => {
    localStorage.setItem("weather.favorites", JSON.stringify([{ name: "Kiel", detail: "Schleswig-Holstein", latitude: 54.32, longitude: 10.12 }]));
  });
  await page.goto("/#timer");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("kiel");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#weather$/);
  await expect(activePage(page).getByRole("region", { name: "Wetter für Kiel" })).toBeVisible();
  expect(new URL(calls.at(-1)!).searchParams.get("latitude")).toBe("54.3200");
});
