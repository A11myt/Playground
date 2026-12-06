import { expect, test, type Locator, type Page } from "@playwright/test";

// Prio List: undo after deleting, reordering within a priority.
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

/** Task texts in the order shown. */
const shownTexts = (list: Locator) =>
  list.locator("li[data-prio-id] button[title='Zum Umbenennen antippen']").allTextContents();

async function openFresh(page: Page) {
  await page.goto("/#prio-list");
  const list = activePage(page);
  await expect(list).toContainText("Prio List");
  return list;
}

async function addTask(list: Locator, text: string, priority: "Hoch" | "Mittel" | "Niedrig") {
  await list.getByPlaceholder("Neue Aufgabe hinzufügen…").fill(text);
  await list.getByRole("combobox", { name: "Priorität" }).selectOption({ label: priority });
  await list.getByRole("button", { name: "Hinzufügen" }).click();
  await expect(list.getByRole("button", { name: text, exact: true })).toBeVisible();
}

test("deleting a task can be undone, also after a reload of the list state", async ({ page }) => {
  const errors = collectErrors(page);
  const list = await openFresh(page);
  const before = await shownTexts(list);

  await list.getByRole("listitem").filter({ hasText: "Storybook-Stories schreiben" }).getByRole("button", { name: "Aufgabe löschen" }).click();
  await expect(list.getByRole("listitem").filter({ hasText: "Storybook-Stories schreiben" })).toHaveCount(0);
  const status = list.getByRole("status").filter({ hasText: "gelöscht" });
  await expect(status).toContainText("„Storybook-Stories schreiben“ gelöscht");

  await status.getByRole("button", { name: "Rückgängig" }).click();
  await expect(status).toHaveCount(0);
  expect(await shownTexts(list)).toEqual(before);

  // Restored task is persisted again.
  await page.reload();
  expect(await shownTexts(activePage(page))).toEqual(before);
  expect(errors).toEqual([]);
});

test("clearing done tasks can be undone; the undo bar disappears by itself", async ({ page }) => {
  const list = await openFresh(page);
  await list.getByRole("button", { name: "Erledigte löschen" }).click();
  await expect(list.getByText("Kaffee holen")).toHaveCount(0);
  const status = list.getByRole("status").filter({ hasText: "gelöscht" });
  await expect(status).toContainText("1 erledigte Aufgabe gelöscht");
  await status.getByRole("button", { name: "Rückgängig" }).click();
  await expect(list.getByText("Kaffee holen")).toBeVisible();

  await list.getByRole("button", { name: "Erledigte löschen" }).click();
  await expect(status).toBeVisible();
  await expect(status).toHaveCount(0, { timeout: 10_000 });
  await expect(list.getByText("Kaffee holen")).toHaveCount(0);
});

test("reorder within a priority with ↑/↓ on the handle, pages do not flip", async ({ page }) => {
  const errors = collectErrors(page);
  const list = await openFresh(page);
  await addTask(list, "Zweite Hoch", "Hoch");
  await addTask(list, "Dritte Hoch", "Hoch");
  expect((await shownTexts(list)).slice(0, 3)).toEqual(["Portfolio-Projekt aufräumen", "Zweite Hoch", "Dritte Hoch"]);

  const handle = list.getByRole("button", { name: "„Dritte Hoch“ verschieben (Pfeiltaste hoch/runter)" });
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  // Already at the top of "Hoch": a third press must neither move it into
  // another group nor flip to the previous tool.
  await page.keyboard.press("ArrowUp");
  await expect(page).toHaveURL(/#prio-list$/);
  expect((await shownTexts(list)).slice(0, 3)).toEqual(["Dritte Hoch", "Portfolio-Projekt aufräumen", "Zweite Hoch"]);
  await expect(handle).toBeFocused();

  // Never crosses into the next priority group either.
  await list.getByRole("button", { name: "„Zweite Hoch“ verschieben (Pfeiltaste hoch/runter)" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page).toHaveURL(/#prio-list$/);
  expect((await shownTexts(list)).slice(0, 4)).toEqual(["Dritte Hoch", "Portfolio-Projekt aufräumen", "Zweite Hoch", "Storybook-Stories schreiben"]);

  await page.reload();
  expect((await shownTexts(activePage(page))).slice(0, 3)).toEqual(["Dritte Hoch", "Portfolio-Projekt aufräumen", "Zweite Hoch"]);
  expect(errors).toEqual([]);
});

test("reorder within a priority by dragging the handle", async ({ page }) => {
  const list = await openFresh(page);
  await addTask(list, "Zweite Hoch", "Hoch");

  const handle = list.getByRole("button", { name: "„Portfolio-Projekt aufräumen“ verschieben (Pfeiltaste hoch/runter)" });
  const from = (await handle.boundingBox())!;
  const target = (await list.getByRole("listitem").filter({ hasText: "Zweite Hoch" }).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, target.y + target.height / 2, { steps: 8 });
  // Dragging further down into "Mittel" must not move it out of its group.
  await page.mouse.move(from.x + from.width / 2, target.y + target.height * 2.5, { steps: 8 });
  await page.mouse.up();

  expect((await shownTexts(list)).slice(0, 3)).toEqual(["Zweite Hoch", "Portfolio-Projekt aufräumen", "Storybook-Stories schreiben"]);
  await expect(page).toHaveURL(/#prio-list$/);
});
