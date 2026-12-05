import { expect, test } from "@playwright/test";

// Phone layout checks. Run only in the "mobile" project (see playwright.config.ts).
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "phone-only");
});

const activePage = (page: import("@playwright/test").Page) => page.locator('[aria-hidden="false"]');

test("page fits the viewport: no horizontal scroll, footer visible", async ({ page }) => {
  for (const hash of ["", "#text-cutter", "#prio-list", "#radial-menu", "#calculator", "#pizza-calc", "#scroll-animation", "#colors"]) {
    await page.goto(`/${hash}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${hash || "/"}`).toBeLessThanOrEqual(0);

    // Footer bar of the active tool (name + number badge) is fully on screen
    // once the slide transition has finished.
    await expect(activePage(page).locator("[data-tool-footer]"), `footer on ${hash || "/"}`).toBeInViewport({ ratio: 1 });
  }
});

test("active tool chip scrolls into view on deep link", async ({ page }) => {
  await page.goto("/#colors");
  const chip = page.locator('nav button[aria-current="page"]');
  await expect(chip).toContainText("Colors");
  await expect(chip).toBeInViewport({ ratio: 0.9 });
});

test("footer hint talks about swiping on touch devices", async ({ page }) => {
  await page.goto("/");
  await expect(activePage(page).getByText("Wischen für mehr")).toBeVisible();
  await expect(activePage(page).getByText("Weiter scrollen für mehr")).toBeHidden();
});

test("browser bar colour follows the theme", async ({ page }) => {
  await page.goto("/");
  const meta = page.locator('meta[name="theme-color"]');
  await expect(meta).toHaveAttribute("content", "#D8DEE9");
  await page.getByRole("button", { name: "Farbschema wechseln" }).click();
  await expect(meta).toHaveAttribute("content", "#2E3440");
  await page.reload();
  await expect(meta).toHaveAttribute("content", "#2E3440");
});
