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
  await expect(activePage(page).getByText("Wischen", { exact: true })).toBeVisible();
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

/** Real touch gesture via CDP (touchstart → moves → touchend), like a finger on a phone. */
async function swipe(page: import("@playwright/test").Page, from: { x: number; y: number }, by: { dx: number; dy: number }, ms = 150) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 8;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y }] });
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(ms / steps);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + (by.dx * i) / steps, y: from.y + (by.dy * i) / steps }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

/** A point in the middle of the active tool card. */
async function cardCenter(page: import("@playwright/test").Page) {
  const box = (await activePage(page).locator("[data-tool-footer]").boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y - 200 };
}

test("swiping flips between tools", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/#prio-list");
  await expect(activePage(page)).toContainText("Prio List");
  await page.waitForTimeout(600);

  await swipe(page, await cardCenter(page), { dx: 0, dy: -200 }); // finger up
  await expect(page).toHaveURL(/#radial-menu$/);
  await page.waitForTimeout(600);

  await swipe(page, await cardCenter(page), { dx: 0, dy: 200 }); // finger down
  await expect(page).toHaveURL(/#prio-list$/);
  await page.waitForTimeout(600);

  await swipe(page, await cardCenter(page), { dx: -180, dy: 0 }); // finger left
  await expect(page).toHaveURL(/#radial-menu$/);
  await page.waitForTimeout(600);

  await swipe(page, await cardCenter(page), { dx: 180, dy: 0 }); // finger right
  await expect(page).toHaveURL(/#prio-list$/);
  expect(errors).toEqual([]);
});

test("a swipe that scrolls a long tool does not flip the page", async ({ page }) => {
  await page.goto("/#colors");
  await page.waitForTimeout(600);
  // Colors scrolls inside its own overflow-auto container (the card around it does not).
  const scroller = activePage(page).locator(".overflow-auto").last();
  expect(await scroller.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);

  await swipe(page, await cardCenter(page), { dx: 0, dy: -250 }, 300);
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/#colors$/);
  expect(await scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test("swiping inside a text field does not flip the page", async ({ page }) => {
  await page.goto("/#text-cutter");
  await page.waitForTimeout(600);
  const box = (await activePage(page).getByPlaceholder("Text mit Anführungszeichen hier einfügen…").boundingBox())!;
  await swipe(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, { dx: -150, dy: 0 });
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/#text-cutter$/);
});
