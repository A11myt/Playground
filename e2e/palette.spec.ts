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
