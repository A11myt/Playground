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

  const tools = ["Text Cutter", "Prio List", "Radial Menu", "Calculator", "Pizza Calc", "Scroll Animation", "Colors"];
  for (const [i, name] of tools.entries()) {
    await page.keyboard.press(String(i + 2));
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

test("text cutter keeps escaped quotes", async ({ page }) => {
  await page.goto("/#text-cutter");
  const tool = activePage(page);
  await tool.getByPlaceholder("Text mit Anführungszeichen hier einfügen…").fill('{ "a": "x \\" y" }');
  await expect(tool.getByPlaceholder("Ergebnis erscheint hier")).toHaveValue('{"a":"x \\" y"}');
});
