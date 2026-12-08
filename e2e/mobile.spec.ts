import { expect, test } from "@playwright/test";

// Phone layout checks. Run only in the "mobile" project (see playwright.config.ts).
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "phone-only");
});

const activePage = (page: import("@playwright/test").Page) => page.locator('[aria-hidden="false"]');

test("page fits the viewport: no horizontal scroll, footer visible", async ({ page }) => {
  for (const hash of ["", "#text-cutter", "#prio-list", "#radial-menu", "#calculator", "#pizza-calc", "#scroll-animation", "#colors", "#weather", "#timer"]) {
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

const TOOL_HASHES = ["", "#text-cutter", "#prio-list", "#radial-menu", "#calculator", "#pizza-calc", "#colors", "#weather", "#timer"];
const TOOL_NAMES: Record<string, string> = {
  "": "Übersicht", "#text-cutter": "Text Cutter", "#prio-list": "Prio List", "#radial-menu": "Radial Menu",
  "#calculator": "Calculator", "#pizza-calc": "Pizza Calc", "#colors": "Colors", "#weather": "Weather", "#timer": "Timer",
};

/** Opens a tool by deep link and waits until the page really shows it (the hash is applied after hydration). */
async function openTool(page: import("@playwright/test").Page, hash: string) {
  await page.goto(`/${hash}`);
  await expect(activePage(page).locator("[data-tool-footer]")).toContainText(TOOL_NAMES[hash]);
  await page.waitForTimeout(600); // slide transition
}

test("tap targets in every tool are at least 40 px", async ({ page }) => {
  for (const hash of TOOL_HASHES) {
    await openTool(page, hash);
    // Radial menu items only exist for the finger once the menu is open.
    if (hash === "#radial-menu") {
      await activePage(page).getByRole("button", { name: "Menü öffnen" }).click();
      await page.waitForTimeout(400);
    }
    const small = await activePage(page).evaluate((root) =>
      [...root.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")]
        .filter((el) => el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden")
        .filter((el) => !(el as HTMLButtonElement).disabled && getComputedStyle(el).pointerEvents !== "none")
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && Math.min(r.width, r.height) < 40)
        .map(({ el, r }) => `${el.tagName} "${el.getAttribute("aria-label") ?? el.textContent?.trim()}" ${Math.round(r.width)}×${Math.round(r.height)}`)
    );
    expect(small, `small tap targets on ${hash || "/"}`).toEqual([]);
  }
});

// Checkboxes and radios are left out: iOS only zooms into text fields.
test("form fields use ≥ 16 px text so iOS does not zoom on focus", async ({ page }) => {
  for (const hash of ["#text-cutter", "#prio-list", "#pizza-calc", "#weather", "#timer"]) {
    await openTool(page, hash);
    const sizes = await activePage(page).evaluate((root) =>
      [...root.querySelectorAll<HTMLElement>("input:not([type=checkbox]):not([type=radio]), select, textarea")].map((el) => parseFloat(getComputedStyle(el).fontSize))
    );
    expect(sizes.length, hash).toBeGreaterThan(0);
    for (const size of sizes) expect(size, hash).toBeGreaterThanOrEqual(16);
  }
});

test("number fields open the decimal keypad", async ({ page }) => {
  await openTool(page, "#pizza-calc");
  const fields = activePage(page).locator('input[type="number"]');
  await expect(fields).toHaveCount(4);
  for (const field of await fields.all()) await expect(field).toHaveAttribute("inputmode", "decimal");
});

test("prio list: input gets a full row, adding works by tap", async ({ page }) => {
  await openTool(page, "#prio-list");
  const root = activePage(page);
  const input = root.getByPlaceholder("Neue Aufgabe hinzufügen…");
  const form = (await root.locator("form").boundingBox())!;
  const box = (await input.boundingBox())!;
  expect(box.width).toBeGreaterThan(form.width - 2);
  await input.fill("Handy-Test");
  await root.getByRole("button", { name: "Hinzufügen" }).tap();
  await expect(root.getByText("Handy-Test")).toBeVisible();
  await root.getByRole("listitem").filter({ hasText: "Handy-Test" }).getByRole("button", { name: "Als erledigt markieren" }).tap();
  await expect(root.getByRole("listitem").filter({ hasText: "Handy-Test" }).getByRole("button", { name: "Als offen markieren" })).toBeVisible();
});

test("texts say tap instead of click on touch devices", async ({ page }) => {
  await page.goto("/");
  await expect(activePage(page).getByText("Tippe eine Kachel an", { exact: false })).toBeVisible();
  await expect(activePage(page).getByText("Zifferntaste", { exact: false })).toBeHidden();
  await openTool(page, "#radial-menu");
  await expect(activePage(page).getByText("Tippe", { exact: true })).toBeVisible();
  await openTool(page, "#calculator");
  await expect(activePage(page).getByText("dann geht auch die Tastatur", { exact: false })).toBeHidden();
});

test.describe("small phone (320 px)", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test("no horizontal overflow, radial menu stays inside the card", async ({ page }) => {
    for (const hash of TOOL_HASHES) {
      await openTool(page, hash);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `horizontal overflow on ${hash || "/"}`).toBeLessThanOrEqual(0);
    }
    await openTool(page, "#radial-menu");
    await activePage(page).getByRole("button", { name: "Menü öffnen" }).click();
    await page.waitForTimeout(500);
    const card = (await activePage(page).locator("[data-tool-card]").boundingBox())!;
    for (const name of ["Copy", "Edit", "Share", "Print"]) {
      const b = (await activePage(page).getByRole("button", { name, exact: true }).boundingBox())!;
      expect(b.x, name).toBeGreaterThanOrEqual(card.x);
      expect(b.x + b.width, name).toBeLessThanOrEqual(card.x + card.width);
    }
  });
});

test("dark mode: secondary text is readable (contrast ≥ 4.5:1)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Farbschema wechseln" }).click();
  const subtitle = activePage(page).getByText("Tippe eine Kachel an", { exact: false }).locator("..");
  const ratio = await subtitle.evaluate((el) => {
    const rgb = (c: string) => c.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    let bgEl: HTMLElement | null = el as HTMLElement;
    while (bgEl && getComputedStyle(bgEl).backgroundColor.match(/rgba\(.*, 0\)|transparent/)) bgEl = bgEl.parentElement;
    const fg = lum(rgb(getComputedStyle(el).color));
    const bg = lum(rgb(getComputedStyle(bgEl!).backgroundColor));
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("Meine Daten: dialog with a merge preview fits the phone and is easy to tap", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("prioList.items", JSON.stringify([{ id: 1, text: "Zahnarzt", priority: 3, done: false }]));
  });
  await page.goto("/#prio-list");
  await page.getByRole("button", { name: "Meine Daten" }).click();
  const d = page.getByRole("dialog", { name: "Meine Daten" });
  const backup = {
    app: "playground",
    version: 1,
    createdAt: "2026-12-06T18:00:00.000Z",
    data: {
      "prioList.items": JSON.stringify([{ id: 1, text: "Vom Handy", priority: 1, done: false }]),
      "weather.favorites": JSON.stringify([{ name: "Köln", detail: "", latitude: 50.94, longitude: 6.96 }]),
    },
  };
  await d.getByLabel("Sicherungsdatei").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(d.getByRole("radio", { name: "Zusammenführen" })).toHaveCount(2);

  const box = (await d.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  expect(await d.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);

  const small = await d.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("button, input:not([type=file]), a[href]")]
      .filter((el) => el.offsetParent !== null && !(el as HTMLButtonElement).disabled)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && Math.min(r.width, r.height) < 40)
      // Checkboxes sit in a label that spans the whole row.
      .filter(({ el }) => !(el instanceof HTMLInputElement && el.type === "checkbox" && el.closest("label")))
      .map(({ el, r }) => `${el.tagName} "${el.getAttribute("aria-label") ?? el.textContent?.trim()}" ${Math.round(r.width)}×${Math.round(r.height)}`)
  );
  expect(small).toEqual([]);
});
