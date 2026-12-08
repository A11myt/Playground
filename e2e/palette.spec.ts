import { expect, test } from "@playwright/test";

const activePage = (page: import("@playwright/test").Page) => page.locator('[aria-hidden="false"]');
const palette = (page: import("@playwright/test").Page) => page.locator("[data-command-palette]");

test("command palette finds a tool and opens it", async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");

  if (isMobile) {
    await page.getByRole("button", { name: "Suchen (Strg+K)" }).tap();
  } else {
    await page.keyboard.press("Control+k");
  }
  await expect(palette(page)).toBeVisible();
  const input = page.getByRole("combobox");
  await expect(input).toBeFocused();

  await input.fill("pomodoro");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(palette(page)).toBeHidden();
  await expect(activePage(page)).toContainText("Timer");
  await expect(page).toHaveURL(/#timer$/);
  expect(errors).toEqual([]);
});

test("command palette: arrows, Esc and actions", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard only");
  await page.goto("/");
  await page.keyboard.press("/");
  await expect(palette(page)).toBeVisible();

  // Typing digits inside the palette must not flip tools.
  await page.keyboard.type("calc");
  await expect(activePage(page)).toContainText("Inhaltsverzeichnis");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toContainText("Pizza Calc");
  await page.keyboard.press("Escape");
  await expect(palette(page)).toBeHidden();

  await page.keyboard.press("Control+k");
  await page.getByRole("combobox").fill("dunkel");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
});

test("command palette starts a timer template without leaving the tool and finds tasks", async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.addInitScript(() => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("timer.presets", JSON.stringify([{ label: "Tee", duration: 240000 }]));
    localStorage.setItem("prioList.items", JSON.stringify([{ id: 1, text: "Milch kaufen", priority: 3, done: false }]));
  });
  await page.goto("/#calculator");
  const open = async () => {
    if (isMobile) await page.getByRole("button", { name: "Suchen (Strg+K)" }).tap();
    else await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();
  };

  await open();
  await page.getByRole("combobox").fill("tee");
  await expect(page.getByRole("option").first()).toContainText("Tee · 4:00 starten");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-palette-toast]")).toContainText("Tee läuft");
  await expect(page).toHaveURL(/#calculator$/); // stayed on the tool
  await expect(page).toHaveTitle(/⏳ (4:00|3:5\d) Tee/);

  // The running timer is listed first and jumps to the Timer.
  await open();
  await expect(page.getByRole("option").first()).toContainText(/Tee: noch/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#timer$/);
  await expect(activePage(page)).toContainText("Tee");

  await page.waitForTimeout(550);
  await open();
  await page.getByRole("combobox").fill("milch");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#prio-list$/);
  expect(errors).toEqual([]);
});

test("quick entry: `t 2:30 Tee` starts a timer, `+ … !hoch @morgen` adds a task", async ({ page, isMobile }) => {
  test.skip(isMobile, "same code path as desktop, palette on touch is covered above");
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/#pizza-calc");

  await page.keyboard.press("Control+k");
  const input = palette(page).getByRole("combobox");
  await input.fill("t 2:30 Tee");
  await expect(palette(page).getByRole("option").first()).toContainText("Timer starten: Tee · 2:30");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-palette-toast]")).toContainText("Tee läuft");
  await expect(page).toHaveTitle(/⏳ 2:\d\d Tee/);

  await page.keyboard.press("Control+k");
  await input.fill("+ Palette testen !hoch @morgen");
  await expect(palette(page).getByRole("option").first()).toContainText("Aufgabe anlegen: Palette testen");
  await expect(palette(page).getByRole("option").first()).toContainText("Hoch · morgen");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-palette-toast]")).toContainText("Palette testen");
  await expect(page).toHaveURL(/#pizza-calc$/);

  await page.keyboard.press("3");
  const list = activePage(page);
  await expect(list.getByText("Palette testen")).toBeVisible();
  await expect(list).toContainText("morgen");

  // Incomplete input can't be run.
  await page.keyboard.press("Control+k");
  await input.fill("+ Milch @irgendwann");
  await expect(palette(page).getByRole("option").first()).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(palette(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("command palette calculates, copies and continues in the Calculator", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "clipboard permission only on desktop Chromium");
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox");
  await input.fill("2+");
  await expect(page.getByRole("option").first()).toContainText("Rechnung unvollständig");
  await input.fill("2+3*4");
  await expect(page.getByRole("option").first()).toContainText("2 + 3 × 4 = 14");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-palette-toast]")).toContainText("14 kopiert");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("14");
  // Still on the overview: copying does not switch tools.
  await expect(activePage(page)).toContainText("Inhaltsverzeichnis");

  await page.keyboard.press("Control+k");
  await input.fill("(1,5+2)*2");
  await page.getByRole("option", { name: /Im Calculator weiterrechnen mit 7/ }).click();
  await expect(page).toHaveURL(/#calculator$/);
  const calc = activePage(page);
  await expect(calc.locator("output")).toHaveText("7");
  const history = calc.getByRole("region", { name: "Verlauf" });
  await expect(history).toContainText("(1.5 + 2) × 2 =");
  await expect(history).toContainText("2 + 3 × 4 =");
  expect(errors).toEqual([]);
});

test("empty palette shows examples and recently used entries first", async ({ page, isMobile }) => {
  await page.goto("/");
  const open = async () => {
    if (isMobile) await page.getByRole("button", { name: "Suchen (Strg+K)" }).tap();
    else await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();
  };

  await open();
  const options = page.getByRole("option");
  await expect(options.first()).toContainText("Übersicht");
  // An example fills the input and turns into a quick entry.
  await palette(page).locator("[data-palette-examples]").getByRole("button", { name: "19,90*3" }).click();
  await expect(page.getByRole("combobox")).toHaveValue("19,90*3");
  await expect(options.first()).toContainText("19.9 × 3 = 59.7");

  await page.getByRole("combobox").fill("wetter");
  await options.filter({ hasText: "Weather" }).first().click();
  await expect(page).toHaveURL(/#weather$/);

  // Reopened (also after a reload): Weather comes first, marked "zuletzt".
  await page.reload();
  await open();
  await expect(options.first()).toContainText("Weather");
  await expect(options.first()).toContainText("zuletzt");
  await expect(palette(page).locator("[data-palette-examples]")).toBeVisible();
  await page.getByRole("combobox").fill("x");
  await expect(palette(page).locator("[data-palette-examples]")).toBeHidden();
});
