import { expect, test, type Page } from "@playwright/test";

// Fails the test on any console error or uncaught exception (incl. hydration warnings).
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

/** The visible tool page (the others are moved out of view with aria-hidden). */
const activePage = (page: Page) => page.locator('[aria-hidden="false"]');

test("every tool can be opened via number keys without errors", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.getByText("Playground").first()).toBeVisible();

  const tools = ["Text Cutter", "Prio List", "Radial Menu", "Calculator", "Pizza Calc", "Scroll Animation", "Colors", "Weather", "Timer"];
  for (const [i, name] of tools.entries()) {
    await page.keyboard.press(String((i + 2) % 10)); // tool 10 has the key 0
    await expect(activePage(page)).toContainText(name);
    await page.waitForTimeout(550); // slide transition
  }
  expect(errors).toEqual([]);
});

test("deep link opens a tool and the hash follows navigation", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#calculator");
  await expect(activePage(page).getByLabel("Taschenrechner")).toBeVisible();

  await page.waitForTimeout(550);
  await page.keyboard.press("6");
  await expect(page).toHaveURL(/#pizza-calc$/);

  await page.keyboard.press("1");
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test("stored dark theme is applied before React hydrates", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  // Block JS bundles: only the theme script in <head> can set the class now.
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(errors.filter((e) => !e.includes("Failed to load resource") && !/ChunkLoadError|Loading chunk/.test(e))).toEqual([]);
});

test("prio list survives a reload", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#prio-list");
  const list = activePage(page);
  await list.getByPlaceholder("Neue Aufgabe hinzufügen…").fill("Smoke-Test-Aufgabe");
  await list.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(list.getByText("Smoke-Test-Aufgabe")).toBeVisible();

  await page.reload();
  await expect(activePage(page).getByText("Smoke-Test-Aufgabe")).toBeVisible();
  expect(errors).toEqual([]);
});

test("prio list: rename, change priority, clear done", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#prio-list");
  const list = activePage(page);

  // Default list: "Kaffee holen" is done.
  await list.getByRole("button", { name: "Portfolio-Projekt aufräumen", exact: true }).click();
  const field = list.getByRole("textbox", { name: "Aufgabe umbenennen" });
  await field.fill("Portfolio umbenannt 123");
  await field.press("Enter");
  await expect(list.getByRole("button", { name: "Portfolio umbenannt 123", exact: true })).toBeVisible();
  // Typing digits/arrows in the field must not flip pages.
  await expect(page).toHaveURL(/#prio-list$/);

  // Escape cancels.
  await list.getByRole("button", { name: "Portfolio umbenannt 123", exact: true }).click();
  await field.fill("verworfen");
  await field.press("Escape");
  await expect(list.getByRole("button", { name: "Portfolio umbenannt 123", exact: true })).toBeVisible();

  // Priority badge cycles Hoch -> Mittel.
  await list.getByRole("button", { name: "Priorität Hoch, ändern zu Mittel" }).click();
  await expect(list.getByRole("button", { name: /^Priorität Hoch/ })).toHaveCount(0);

  await list.getByRole("button", { name: "Erledigte löschen" }).click();
  await expect(list.getByText("Kaffee holen")).toHaveCount(0);
  await expect(list.getByText("0 erledigt", { exact: false })).toBeVisible();
  await expect(list.getByRole("button", { name: "Erledigte löschen" })).toHaveCount(0);

  await page.reload();
  await expect(activePage(page).getByRole("button", { name: "Portfolio umbenannt 123", exact: true })).toBeVisible();
  await expect(activePage(page).getByText("Kaffee holen")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("calculator keeps a history that survives a reload", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#calculator");
  const calc = activePage(page);
  for (const key of ["1", "2", "+", "3", "0", "="]) await calc.getByRole("button", { name: key, exact: true }).click();
  await expect(calc.locator("output")).toHaveText("42");

  const history = calc.getByRole("region", { name: "Verlauf" });
  await expect(history.getByRole("button", { name: /12 \+ 30 =\s*42/ })).toBeVisible();

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await history.getByRole("button", { name: "Kopieren" }).click();
  await expect(history.getByRole("button", { name: "Kopiert ✓" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("12 + 30 = 42");

  await page.reload();
  const after = activePage(page);
  await after.getByRole("button", { name: "C", exact: true }).click();
  await after.getByRole("region", { name: "Verlauf" }).getByRole("button", { name: /42/ }).click();
  await expect(after.locator("output")).toHaveText("42");

  await after.getByRole("button", { name: "Vorzeichen wechseln" }).click();
  await expect(after.locator("output")).toHaveText("-42");

  await after.getByRole("button", { name: "Leeren" }).click();
  await expect(after.getByRole("region", { name: "Verlauf" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("calculator repeats = and shows a clean pending operand", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#calculator");
  const calc = activePage(page);
  const pad = calc.getByLabel("Taschenrechner");
  await pad.click();
  // 0.1 + 0.2 + : the pending line must not show 0.30000000000000004.
  await page.keyboard.type(".1+.2+");
  await expect(pad.getByText("0.3 +", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.keyboard.type("2+3");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
  await expect(calc.locator("output")).toHaveText("11");
  const history = calc.getByRole("region", { name: "Verlauf" });
  await expect(history.getByRole("button", { name: /8 \+ 3 =\s*11/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("text cutter keeps escaped quotes", async ({ page }) => {
  await page.goto("/#text-cutter");
  const tool = activePage(page);
  await tool.getByPlaceholder("Text mit Anführungszeichen hier einfügen…").fill('{ "a": "x \\" y" }');
  await expect(tool.getByPlaceholder("Ergebnis erscheint hier")).toHaveValue('{"a":"x \\" y"}');
});

test("arrow, page and Home/End keys flip pages; footer buttons too", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/#prio-list");
  await expect(activePage(page)).toContainText("Prio List");
  await page.waitForTimeout(550);

  await page.keyboard.press("ArrowDown");
  await expect(page).toHaveURL(/#radial-menu$/);
  await page.waitForTimeout(550);
  await page.keyboard.press("PageUp");
  await expect(page).toHaveURL(/#prio-list$/);
  await page.waitForTimeout(550);
  await page.keyboard.press("End");
  await expect(page).toHaveURL(/#timer$/);
  await page.waitForTimeout(550);
  await page.keyboard.press("Home");
  await expect(page).toHaveURL(/\/$/);
  await page.waitForTimeout(550);

  const footer = activePage(page).locator("[data-tool-footer]");
  await expect(footer.getByRole("button", { name: "Vorheriges Tool" })).toBeDisabled();
  await footer.getByRole("button", { name: "Nächstes Tool" }).click();
  await expect(page).toHaveURL(/#text-cutter$/);
  await expect(page.locator("[data-page-announcer]")).toHaveText("Text Cutter, Tool 2 von 10");
  await page.waitForTimeout(550);
  await activePage(page).locator("[data-tool-footer]").getByRole("button", { name: "Vorheriges Tool" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(errors).toEqual([]);
});

test("arrow keys in a text field do not flip the page", async ({ page }) => {
  await page.goto("/#prio-list");
  await page.waitForTimeout(550);
  await activePage(page).getByPlaceholder("Neue Aufgabe hinzufügen…").focus();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/#prio-list$/);
});

test("hidden tool pages are not reachable with Tab", async ({ page }) => {
  await page.goto("/#text-cutter");
  await page.waitForTimeout(550);
  // Off-screen pages are inert, so none of their controls can take focus.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    const inHiddenPage = await page.evaluate(() => !!document.activeElement?.closest('[aria-hidden="true"]'));
    expect(inHiddenPage).toBe(false);
  }
});

test.describe("theme follows the system until chosen", () => {
  test.use({ colorScheme: "dark" });

  test("dark system without stored choice: dark before hydration", async ({ page }) => {
    await page.route("**/_next/static/chunks/**", (route) => route.abort());
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#2E3440");
  });

  test("switches live with the system, a stored choice wins", async ({ page }) => {
    const errors = collectErrors(page);
    const html = page.locator("html");
    await page.goto("/");
    await expect(html).toHaveClass(/\bdark\b/);

    // The listener exists only after hydration, which can lag under load:
    // flip the system setting again until the page follows.
    await expect(async () => {
      await page.emulateMedia({ colorScheme: "dark" });
      await page.emulateMedia({ colorScheme: "light" });
      await expect(html).not.toHaveClass(/\bdark\b/, { timeout: 500 });
    }).toPass();
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveClass(/\bdark\b/);

    // Explicit choice: light, and it stays light when the system changes or on reload.
    await page.getByRole("button", { name: "Farbschema wechseln" }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");
    await page.emulateMedia({ colorScheme: "light" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).not.toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(html).not.toHaveClass(/\bdark\b/);
    expect(errors).toEqual([]);
  });
});
