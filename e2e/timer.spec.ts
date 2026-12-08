import { expect, test, type Page } from "@playwright/test";

const activePage = (page: Page) => page.locator('[aria-hidden="false"]');

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

test("key 0 opens tool 10 (Timer)", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "keyboard");
  await page.goto("/");
  await expect(activePage(page).getByRole("button", { name: /Timer/ }).locator("kbd")).toHaveText("0");
  await page.keyboard.press("0");
  await expect(page).toHaveURL(/#timer$/);
  await expect(activePage(page).getByLabel("Verbleibende Zeit")).toBeVisible();
});

test("countdown with a custom duration rings and survives a reload", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);
  const display = timer.getByLabel("Verbleibende Zeit");

  // Invalid input is rejected with a hint.
  await timer.getByLabel(/Eigene Dauer/).fill("abc");
  await timer.getByRole("button", { name: "Setzen", exact: true }).click();
  await expect(timer.getByText(/Bitte Minuten/)).toBeVisible();

  await timer.getByLabel(/Eigene Dauer/).fill("0:02");
  await timer.getByRole("button", { name: "Setzen", exact: true }).click();
  await expect(display).toHaveText("0:02");
  await timer.getByRole("button", { name: "Start" }).click();
  await expect(timer.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(timer.getByText("Zeit abgelaufen!")).toBeVisible({ timeout: 5000 });
  await expect(display).toHaveText("0:00");

  // Preset + reload: the paused countdown is remembered.
  await timer.getByRole("button", { name: "3 min" }).click();
  await expect(display).toHaveText("3:00");
  await page.reload();
  await expect(activePage(page).getByLabel("Verbleibende Zeit")).toHaveText("3:00");
  expect(errors).toEqual([]);
});

test("stopwatch counts, records laps and resets", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);
  await timer.getByRole("tab", { name: "Stoppuhr" }).click();
  const display = timer.getByLabel("Gemessene Zeit");
  await expect(display).toHaveText("0:00.00");

  await timer.getByRole("button", { name: "Start" }).click();
  await expect(display).not.toHaveText("0:00.00");
  await timer.getByRole("button", { name: "Runde" }).click();
  await timer.getByRole("button", { name: "Runde" }).click();
  await expect(timer.getByRole("list", { name: "Runden" }).getByRole("listitem")).toHaveCount(2);

  await timer.getByRole("button", { name: "Stopp" }).click();
  const stopped = await display.textContent();
  await page.waitForTimeout(300);
  await expect(display).toHaveText(stopped!);

  await timer.getByRole("button", { name: "Zurücksetzen", exact: true }).click();
  await expect(display).toHaveText("0:00.00");
  await expect(timer.getByRole("list", { name: "Runden" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("keyboard controls the timer and the tab title shows the time", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "keyboard");
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);
  const display = timer.getByLabel("Verbleibende Zeit");
  const baseTitle = await page.title();
  await expect(display).toHaveText("5:00");

  // Space starts, the title follows the countdown, "+" adds a minute.
  await page.keyboard.press(" ");
  await expect(timer.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page).toHaveTitle(/^⏳ (5:00|4:5\d) · /);
  await page.keyboard.press("+");
  await expect(display).toHaveText(/^(6:00|5:5\d)$/);

  // Space pauses, the title is back to normal, R resets.
  await page.keyboard.press(" ");
  await expect(timer.getByRole("button", { name: "Start" })).toBeVisible();
  await expect(page).toHaveTitle(baseTitle);
  await page.keyboard.press("r");
  await expect(display).toHaveText("5:00");

  // Stopwatch: Space starts, L records a lap, Space stops, R resets.
  await timer.getByRole("tab", { name: "Stoppuhr" }).click();
  // The clicked tab has focus, Space would press it: move focus away.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press(" ");
  await expect(page).toHaveTitle(/^⏱ \d+:\d\d · /);
  await page.keyboard.press("l");
  await expect(timer.getByRole("list", { name: "Runden" }).getByRole("listitem")).toHaveCount(1);
  await page.keyboard.press(" ");
  await expect(page).toHaveTitle(baseTitle);
  await page.keyboard.press("r");
  await expect(timer.getByLabel("Gemessene Zeit")).toHaveText("0:00.00");

  // On another tool the keys do nothing to the timer.
  await page.keyboard.press("5");
  await page.keyboard.press(" ");
  await expect(page).toHaveTitle(baseTitle);
  expect(errors).toEqual([]);
});

test("several named countdowns run in parallel and ring on their own", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);
  const display = timer.getByLabel("Verbleibende Zeit");
  const chips = timer.getByRole("list", { name: "Alle Timer" });

  // One timer: no chip row yet. Name it and start a long countdown.
  await expect(chips).toHaveCount(0);
  await timer.getByLabel("Name des Timers").fill("Nudeln");
  await timer.getByRole("button", { name: "10 min" }).click();
  await timer.getByRole("button", { name: "Start" }).click();

  // A second, short timer runs at the same time.
  await timer.getByRole("button", { name: "+ Timer" }).click();
  await expect(chips.getByRole("button")).toHaveCount(2);
  await expect(display).toHaveText("5:00");
  await timer.getByLabel("Name des Timers").fill("Tee");
  await timer.getByLabel(/Eigene Dauer/).fill("0:02");
  await timer.getByRole("button", { name: "Setzen", exact: true }).click();
  await timer.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveTitle(/^⏳ 0:0\d Tee \(\+1\) · /);

  await expect(timer.getByText("Zeit abgelaufen!")).toBeVisible({ timeout: 5000 });
  await expect(page).toHaveTitle(/^⏰ Tee abgelaufen! · /);

  // The first one kept running.
  await chips.getByRole("button", { name: /Nudeln/ }).click();
  await expect(timer.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(display).toHaveText(/^(10:00|9:5\d)$/);

  // Both survive a reload; removing one leaves a single timer without chips.
  await page.reload();
  const after = activePage(page);
  await expect(after.getByRole("list", { name: "Alle Timer" }).getByRole("button")).toHaveCount(2);
  await after.getByRole("list", { name: "Alle Timer" }).getByRole("button", { name: /Tee/ }).click();
  await after.getByRole("button", { name: "„Tee“ entfernen" }).click();
  await expect(after.getByRole("list", { name: "Alle Timer" })).toHaveCount(0);
  await expect(after.getByLabel("Name des Timers")).toHaveValue("Nudeln");
  expect(errors).toEqual([]);
});

test("own presets: remember, apply, start a second timer while one runs, delete", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);
  const display = timer.getByLabel("Verbleibende Zeit");
  const presets = timer.getByRole("list", { name: "Eigene Vorlagen" });

  await timer.getByLabel("Name des Timers").fill("Tee");
  await timer.getByLabel(/Eigene Dauer/).fill("4");
  await timer.getByRole("button", { name: "Setzen", exact: true }).click();
  await timer.getByRole("button", { name: "☆ Als Vorlage merken" }).click();
  await expect(timer.getByRole("button", { name: "★ Vorlage" })).toBeVisible();
  await expect(presets.getByRole("button")).toHaveText(["Tee · 4:00"]);

  // The preset survives a reload and sets duration and name.
  await page.reload();
  await timer.getByRole("button", { name: "10 min" }).click();
  await timer.getByLabel("Name des Timers").fill("");
  await presets.getByRole("button", { name: "Tee · 4:00" }).click();
  await expect(display).toHaveText("4:00");
  await expect(timer.getByLabel("Name des Timers")).toHaveValue("Tee");

  // While it runs, a quick pick starts a second timer instead of stopping it.
  await timer.getByRole("button", { name: "Start" }).click();
  await timer.getByRole("button", { name: "3 min" }).click();
  await expect(timer.getByRole("list", { name: "Alle Timer" }).getByRole("button")).toHaveCount(2);
  await expect(display).toHaveText("3:00");
  await expect(timer.getByRole("list", { name: "Alle Timer" }).getByRole("button", { name: /Tee ▶/ })).toBeVisible();

  // Edit mode deletes presets.
  await timer.getByRole("button", { name: "Bearbeiten" }).click();
  await presets.getByRole("button", { name: "Vorlage Tee · 4:00 löschen" }).click();
  await expect(presets).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("interval mode switches between work and rest and finishes", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);
  await timer.getByRole("tab", { name: "Intervall" }).click();
  const panel = timer.getByRole("region", { name: "Intervall" });

  // Default plan is Pomodoro; Tabata is one tap away.
  await expect(panel.getByRole("button", { name: /Pomodoro/ })).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: /Tabata/ }).click();
  await expect(panel.getByLabel("Phase verbleibend")).toHaveText("0:20");

  // Invalid rounds are rejected, then a short own plan: 1 s work, 1 s rest, 2 rounds.
  await panel.getByLabel("Runden").fill("0");
  await panel.getByRole("button", { name: "Setzen", exact: true }).click();
  await expect(panel.getByText(/Runden 1–99/)).toBeVisible();
  await panel.getByLabel("Arbeit").fill("0:01");
  await panel.getByLabel("Pause").fill("0:01");
  await panel.getByLabel("Runden").fill("2");
  await panel.getByRole("button", { name: "Setzen", exact: true }).click();
  await expect(panel.getByText("Arbeit · Runde 1/2")).toBeVisible();

  await panel.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveTitle(/^🔁 (Arbeit|Pause) \d\/2 /);
  await expect(panel.getByText("Pause · Runde 1/2")).toBeVisible({ timeout: 3000 });
  await expect(panel.getByText("Fertig!")).toBeVisible({ timeout: 5000 });
  await expect(panel.getByRole("button", { name: "Neu starten" })).toBeVisible();

  // The plan and mode survive a reload.
  await page.reload();
  await expect(activePage(page).getByRole("tab", { name: "Intervall" })).toHaveAttribute("aria-selected", "true");
  await expect(activePage(page).getByText("Fertig!")).toBeVisible();
  expect(errors).toEqual([]);
});

test("alarm keeps ringing until it is switched off, from any tool", async ({ page }, testInfo) => {
  const errors = collectErrors(page);
  await page.goto("/#timer");
  const timer = activePage(page);

  // Settings: the notification switch explains itself (headless Chromium
  // always reports notifications as blocked, so it can't be switched on here).
  await timer.getByText(/^Alarm: 1 min wiederholen/).click();
  await expect(timer.getByRole("switch", { name: /Benachrichtigen, wenn/ })).toBeVisible();
  await expect(timer.getByText(/blockiert|fragt beim Einschalten|Hintergrund ist\. Am Handy/)).toBeVisible();
  // Keeping the screen on must not break anything (localhost may allow it).
  const awake = timer.getByRole("switch", { name: /Bildschirm anlassen/ });
  if (await awake.isEnabled()) {
    await awake.check();
    await expect(timer.getByText(/· Bildschirm an/)).toBeVisible();
  }

  await timer.getByLabel(/Eigene Dauer/).fill("0:01");
  await timer.getByRole("button", { name: "Setzen", exact: true }).click();
  await timer.getByRole("button", { name: "Start" }).click();
  const bar = page.getByRole("alert").filter({ hasText: "Alarm aus" });
  await expect(bar).toContainText("Zeit abgelaufen", { timeout: 5000 });

  // Still ringing after a repeat, also when another tool is shown.
  if (testInfo.project.name === "desktop") await page.keyboard.press("1");
  else await page.goto("/#timer"); // mobile: stay; swiping is covered elsewhere
  await page.waitForTimeout(4500);
  await expect(bar).toBeVisible();
  await bar.getByRole("button", { name: "Alarm aus" }).click();
  await expect(bar).toHaveCount(0);

  // "einmal": the bar goes away by itself.
  await page.goto("/#timer");
  await page.reload();
  const again = activePage(page);
  await again.getByText(/^Alarm:/).click();
  await again.getByRole("group", { name: "Alarm wiederholen" }).getByRole("button", { name: "einmal" }).click();
  await again.getByRole("button", { name: /Start|Neu starten/ }).click();
  await expect(page.getByText("Zeit abgelaufen!")).toBeVisible({ timeout: 5000 });
  await expect(bar).toHaveCount(0);
  expect(errors).toEqual([]);
});
