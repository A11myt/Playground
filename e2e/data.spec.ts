import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

// "Meine Daten": overview, reset, backup download and restore.

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

const activePage = (page: Page) => page.locator('[aria-hidden="false"]');
const dialog = (page: Page) => page.getByRole("dialog", { name: "Meine Daten" });

const ITEMS = [
  { id: 1, text: "Backup-Aufgabe", priority: 3, done: false },
  { id: 2, text: "Erledigt", priority: 1, done: true },
];

async function seed(page: Page) {
  await page.addInitScript((items) => {
    // Only seed once per test, not again after the reload a reset causes.
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("prioList.items", JSON.stringify(items));
    localStorage.setItem("weather.unit", "F");
  }, ITEMS);
}

test("shows stored data per tool and downloads a backup", async ({ page }) => {
  const errors = collectErrors(page);
  await seed(page);
  await page.goto("/#prio-list");
  await page.getByRole("button", { name: "Meine Daten" }).click();

  const d = dialog(page);
  await expect(d).toBeVisible();
  await expect(d.locator('[data-area="prio-list"]')).toContainText("2 Aufgaben, 1 erledigt");
  await expect(d.locator('[data-area="weather"]')).toContainText("°F");
  await expect(d.locator('[data-area="pizza-calc"]')).toContainText("Keine Eingaben"); // mounted tools store their (empty) defaults

  // Typing in the dialog must not flip tools.
  await page.keyboard.press("5");
  await expect(page).toHaveURL(/#prio-list$/);

  const downloadPromise = page.waitForEvent("download");
  await d.getByRole("button", { name: "Sicherung herunterladen" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^playground-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const backup = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(backup).toMatchObject({ app: "playground", version: 1 });
  expect(JSON.parse(backup.data["prioList.items"])).toEqual(ITEMS);
  expect(backup.data["weather.unit"]).toBe("F");

  await page.keyboard.press("Escape");
  await expect(d).toBeHidden();
  expect(errors).toEqual([]);
});

test("reset asks once more and clears only that tool", async ({ page }) => {
  const errors = collectErrors(page);
  await seed(page);
  await page.goto("/#prio-list");
  await expect(activePage(page).getByText("Backup-Aufgabe")).toBeVisible();

  await page.getByRole("button", { name: "Meine Daten" }).click();
  const row = dialog(page).locator('[data-area="prio-list"]');
  await row.getByRole("button", { name: "Zurücksetzen" }).click();
  await row.getByRole("button", { name: "Wirklich löschen?" }).click();

  // No reload: the list falls back to the example tasks right away.
  await expect(dialog(page).getByRole("status")).toHaveText("Prio List zurückgesetzt.");
  await expect(row).toContainText("3 Aufgaben, 1 erledigt");
  await page.keyboard.press("Escape");
  await expect(activePage(page).getByText("Portfolio-Projekt aufräumen")).toBeVisible();
  await expect(activePage(page).getByText("Backup-Aufgabe")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("weather.unit"))).toBe("F");
  expect(errors).toEqual([]);
});

test("restores chosen areas from a backup file", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#prio-list");
  await page.getByRole("button", { name: "Meine Daten" }).click();
  const d = dialog(page);

  // A foreign file is rejected with a message.
  await d.getByLabel("Sicherungsdatei").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"foo":1}') });
  await expect(d.getByRole("alert")).toContainText("keine Playground-Sicherung");

  const backup = {
    app: "playground",
    version: 1,
    createdAt: "2026-12-01T09:00:00.000Z",
    data: { "prioList.items": JSON.stringify(ITEMS), theme: "dark" },
  };
  await d.getByLabel("Sicherungsdatei").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(d).toContainText("Sicherung vom");
  const prio = d.locator('[data-area="prio-list"]');
  await expect(prio).toContainText("Sicherung: 2 Aufgaben, 1 erledigt");
  await expect(prio.getByRole("checkbox")).toBeChecked();
  // Merging is preselected for the task list; this test replaces it.
  await expect(prio.getByRole("radio", { name: "Zusammenführen" })).toHaveAttribute("aria-checked", "true");
  await prio.getByRole("radio", { name: "Ersetzen" }).click();
  await expect(prio.getByRole("radio", { name: "Ersetzen" })).toHaveAttribute("aria-checked", "true");
  // Leave the theme as it is.
  await d.locator('[data-area="theme"]').getByRole("checkbox").uncheck();
  await d.getByRole("button", { name: "1 Bereich übernehmen" }).click();
  await expect(d.getByRole("status")).toHaveText("Übernommen: Prio List.");
  await page.keyboard.press("Escape");

  await expect(activePage(page).getByText("Backup-Aufgabe")).toBeVisible();
  await expect(activePage(page).getByText("Portfolio-Projekt aufräumen")).toHaveCount(0); // replaced
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  expect(errors).toEqual([]);
});

test("merges tasks and saved places instead of replacing them", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("prioList.items", JSON.stringify([{ id: 1, text: "Nur am Desktop", priority: 2, done: false }, { id: 2, text: "Zahnarzt", priority: 3, done: false }]));
    localStorage.setItem("weather.favorites", JSON.stringify([{ name: "Berlin", detail: "", latitude: 52.52, longitude: 13.4 }]));
  });
  await page.goto("/#prio-list");
  await page.getByRole("button", { name: "Meine Daten" }).click();
  const d = dialog(page);
  const backup = {
    app: "playground",
    version: 1,
    createdAt: "2026-12-06T18:00:00.000Z",
    data: {
      "prioList.items": JSON.stringify([
        { id: 1, text: "Vom Handy", priority: 1, done: false },
        { id: 2, text: "zahnarzt", priority: 3, done: true },
      ]),
      "weather.favorites": JSON.stringify([{ name: "Köln", detail: "", latitude: 50.94, longitude: 6.96 }]),
    },
  };
  await d.getByLabel("Sicherungsdatei").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(d.locator('[data-area="prio-list"]')).toContainText("Zusammenführen: 1 neue Aufgabe, 1 Aufgabe ergänzt (erledigt/fällig)");
  await expect(d.locator('[data-area="weather"]')).toContainText("Zusammenführen: 1 neuer gemerkter Ort");
  await d.getByRole("button", { name: "2 Bereiche übernehmen" }).click();
  await expect(d.getByRole("status")).toHaveText("Übernommen: Prio List (zusammengeführt), Weather (zusammengeführt).");
  await page.keyboard.press("Escape");

  const list = activePage(page);
  await expect(list.getByText("Nur am Desktop")).toBeVisible();
  await expect(list.getByText("Vom Handy")).toBeVisible();
  const stored = await page.evaluate(() => ({
    items: JSON.parse(localStorage.getItem("prioList.items")!),
    places: JSON.parse(localStorage.getItem("weather.favorites")!),
  }));
  expect(stored.items.map((i: { text: string; done: boolean }) => [i.text, i.done])).toEqual([
    ["Nur am Desktop", false],
    ["Zahnarzt", true],
    ["Vom Handy", false],
  ]);
  expect(stored.places.map((p: { name: string }) => p.name)).toEqual(["Berlin", "Köln"]);
  expect(errors).toEqual([]);
});

test("changes in another tab show up without reload", async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  const errors = [...collectErrors(a), ...collectErrors(b)];
  await a.goto("/#prio-list");
  await b.goto("/#prio-list");
  await expect(activePage(b).getByText("Portfolio-Projekt aufräumen")).toBeVisible();

  const list = activePage(a);
  await list.getByPlaceholder("Neue Aufgabe hinzufügen…").fill("Aus dem anderen Tab");
  await list.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(activePage(b).getByText("Aus dem anderen Tab")).toBeVisible();

  // The theme follows too.
  const wasDark = await b.evaluate(() => document.documentElement.classList.contains("dark"));
  await a.getByRole("button", { name: "Farbschema wechseln" }).click();
  await expect(b.locator("html")).toHaveClass(wasDark ? /^(?!.*\bdark\b)/ : /\bdark\b/);
  expect(errors).toEqual([]);
});

test("transfer link with QR code carries the data to another device", async ({ page, browser }) => {
  const errors = collectErrors(page);
  await seed(page);
  await page.goto("/#prio-list");
  await page.getByRole("button", { name: "Meine Daten" }).click();
  const d = dialog(page);
  await d.getByRole("button", { name: "Aufs Handy mitnehmen" }).click();

  const panel = d.getByRole("region", { name: "Übertragungs-Link" });
  await expect(panel.getByRole("img", { name: "QR-Code mit dem Übertragungs-Link" })).toBeVisible();
  const link = await panel.getByRole("textbox", { name: "Übertragungs-Link" }).inputValue();
  expect(link).toMatch(/\/#daten=z\.[A-Za-z0-9_-]+$/);
  expect(errors).toEqual([]);

  // "Another device": a fresh context without any stored data.
  const other = await browser.newContext();
  const phone = await other.newPage();
  const phoneErrors = collectErrors(phone);
  await phone.goto(link);
  const pd = dialog(phone);
  await expect(pd).toContainText("Übertragungs-Link vom");
  // The data leaves the address bar right away.
  await expect(phone).toHaveURL(/\/$/);
  await expect(pd.locator('[data-area="prio-list"]')).toContainText("Sicherung: 2 Aufgaben, 1 erledigt");
  await pd.getByRole("button", { name: /Bereiche? übernehmen/ }).click();
  await expect(pd.getByRole("status")).toContainText("Übernommen: Prio List");
  await phone.keyboard.press("Escape");
  await phone.goto("/#prio-list");
  await expect(activePage(phone).getByText("Backup-Aufgabe")).toBeVisible();
  expect(await phone.evaluate(() => localStorage.getItem("weather.unit"))).toBe("F");

  // A damaged link shows a message instead of a preview.
  await phone.goto("/#daten=z.kaputt");
  await expect(pd.getByRole("alert")).toContainText("beschädigt");
  expect(phoneErrors).toEqual([]);
  await other.close();
});

test("too much data for a QR code still offers the link", async ({ page }) => {
  await page.addInitScript(() => {
    // Random text barely compresses.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647).toString(36).slice(2);
    const items = Array.from({ length: 80 }, (_, i) => ({ id: i + 1, text: rnd() + rnd(), priority: 2, done: false }));
    localStorage.setItem("prioList.items", JSON.stringify(items));
  });
  await page.goto("/#prio-list");
  await page.getByRole("button", { name: "Meine Daten" }).click();
  const d = dialog(page);
  await d.getByRole("button", { name: "Aufs Handy mitnehmen" }).click();
  const panel = d.getByRole("region", { name: "Übertragungs-Link" });
  await expect(panel.getByRole("note")).toContainText("Zu viele Daten für einen QR-Code");
  await expect(panel.getByRole("img")).toHaveCount(0);
  await expect(panel.getByRole("textbox", { name: "Übertragungs-Link" })).toHaveValue(/#daten=z\./);
});

test("reminds about an old backup until a new one is made", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("prioList.items", JSON.stringify([{ id: 1, text: "Wichtig", priority: 3, done: false }]));
    localStorage.setItem("playground.lastBackup", JSON.stringify({ at: new Date(Date.now() - 40 * 86_400_000).toISOString(), via: "file" }));
  });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Meine Daten (Sicherung empfohlen)" });
  await expect(button.locator("[data-backup-reminder]")).toBeVisible();
  await button.click();
  const d = dialog(page);
  await expect(d.locator("[data-last-backup]")).toHaveText("Zuletzt gesichert: vor 40 Tagen (Datei). Älter als 30 Tage, Zeit für eine neue Sicherung.");

  const download = page.waitForEvent("download");
  await d.getByRole("button", { name: "Sicherung herunterladen" }).click();
  await download;
  await expect(d.locator("[data-last-backup]")).toHaveText("Zuletzt gesichert: heute (Datei).");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-backup-reminder]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Meine Daten", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
