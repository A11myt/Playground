import { expect, test, type Page } from "@playwright/test";

// Pizza Calc: several pizzas per side, Blechpizza, inputs survive a reload.
// Runs on desktop and phone (see playwright.config.ts).

const activePage = (page: Page) => page.locator('[aria-hidden="false"]');

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

async function open(page: Page) {
  await page.goto("/#pizza-calc");
  const root = activePage(page);
  await expect(root).toContainText("Pizza Calc");
  return root;
}

test("two small pizzas against one large, kept after reload, reset clears", async ({ page }) => {
  const errors = collectErrors(page);
  let root = await open(page);
  await expect(root).toContainText("Preis und Größe für beide Pizzen eingeben");

  await root.getByLabel("Pizza 1 Preis pro Stück in Euro").fill("8");
  await root.getByLabel("Pizza 1 Durchmesser in Zentimetern").fill("26");
  await root.getByRole("button", { name: "Pizza 1: eine mehr" }).click();
  await expect(root.getByLabel("Pizza 1 Anzahl")).toHaveText("2");
  await expect(root).toContainText("Gesamtpreis: 16.00 €");

  await root.getByLabel("Pizza 2 Preis pro Stück in Euro").fill("15");
  await root.getByLabel("Pizza 2 Durchmesser in Zentimetern").fill("40");
  // 2 × 26 cm = 1062 cm² for 16 €, 40 cm = 1257 cm² for 15 €
  await expect(root).toContainText("Pizza 2 hat 18 % mehr Fläche");
  await expect(root).toContainText("Du sparst 3.93 € (20.8 %) mit Pizza 2.");

  await page.reload();
  root = activePage(page);
  await expect(root.getByLabel("Pizza 1 Anzahl")).toHaveText("2");
  await expect(root.getByLabel("Pizza 2 Durchmesser in Zentimetern")).toHaveValue("40");
  await expect(root).toContainText("Du sparst 3.93 €");

  await root.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect(root).toContainText("Preis und Größe für beide Pizzen eingeben");
  await expect(root.getByLabel("Pizza 1 Anzahl")).toHaveText("1");
  expect(errors).toEqual([]);
});

test("Blechpizza uses length × width and tells which offer is too expensive", async ({ page }) => {
  const errors = collectErrors(page);
  const root = await open(page);

  await root.getByRole("group", { name: "Pizza 1 Form" }).getByRole("button", { name: "Blech" }).click();
  await expect(root.getByLabel("Pizza 1 Durchmesser in Zentimetern")).toHaveCount(0);
  await root.getByLabel("Pizza 1 Preis pro Stück in Euro").fill("30");
  await root.getByLabel("Pizza 1 Länge in Zentimetern").fill("60");
  await root.getByLabel("Pizza 1 Breite in Zentimetern").fill("40");
  await expect(root).toContainText("Fläche: 2400 cm²");

  await root.getByLabel("Pizza 2 Preis pro Stück in Euro").fill("9");
  await root.getByLabel("Pizza 2 Durchmesser in Zentimetern").fill("30");
  await root.getByRole("button", { name: "Pizza 2: eine mehr" }).click();
  await root.getByRole("button", { name: "Pizza 2: eine mehr" }).click();
  // 3 × 30 cm ≈ 2121 cm² for 27 € → 2400 cm² would be worth 30.56 €
  await expect(root).toContainText("Zum cm²-Preis von Pizza 2 würde sie 30.56 € kosten.");
  await expect(root).toContainText("Du sparst 0.56 €");

  await root.getByLabel("Pizza 1 Preis pro Stück in Euro").fill("35");
  await expect(root).toContainText("Pizza 1 ist 4.44 € zu teuer – nimm lieber Pizza 2.");
  expect(errors).toEqual([]);
});
