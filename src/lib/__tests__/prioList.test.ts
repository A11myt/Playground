import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRIO_ITEMS,
  clearDoneItems,
  cyclePriority,
  movePrioItem,
  movePrioItemTo,
  removePrioItems,
  restorePrioItems,
  nextPriority,
  renamePrioItem,
  nextPrioId,
  parsePrioItems,
  serializePrioItems,
  sortPrioItems,
  countOverdue,
  daysUntil,
  dueLabel,
  localIsoDate,
  parseDueDate,
  setPrioDue,
  type PrioItem,
} from "../prioList";

describe("parsePrioItems", () => {
  it("returns null when nothing is stored", () => {
    expect(parsePrioItems(null)).toBeNull();
  });

  it("returns null for broken JSON or a non-array", () => {
    expect(parsePrioItems("{nope")).toBeNull();
    expect(parsePrioItems('{"id":1}')).toBeNull();
  });

  it("round-trips serialized items", () => {
    expect(parsePrioItems(serializePrioItems(DEFAULT_PRIO_ITEMS))).toEqual(DEFAULT_PRIO_ITEMS);
  });

  it("keeps an empty list empty (user deleted everything)", () => {
    expect(parsePrioItems("[]")).toEqual([]);
  });

  it("drops invalid entries and extra fields", () => {
    const raw = JSON.stringify([
      { id: 1, text: "ok", priority: 2, done: false, extra: "x" },
      { id: 2, text: "bad prio", priority: 5, done: false },
      { id: "3", text: "bad id", priority: 1, done: false },
      null,
    ]);
    expect(parsePrioItems(raw)).toEqual([{ id: 1, text: "ok", priority: 2, done: false }]);
  });
});

describe("nextPrioId", () => {
  it("starts at 1 for an empty list", () => {
    expect(nextPrioId([])).toBe(1);
  });

  it("continues after the highest id", () => {
    const items: PrioItem[] = [
      { id: 7, text: "a", priority: 1, done: false },
      { id: 3, text: "b", priority: 1, done: false },
    ];
    expect(nextPrioId(items)).toBe(8);
  });
});

describe("sortPrioItems", () => {
  it("sorts by priority, then by list order, without mutating", () => {
    const items: PrioItem[] = [
      { id: 2, text: "low", priority: 1, done: false },
      { id: 3, text: "high b", priority: 3, done: false },
      { id: 1, text: "high a", priority: 3, done: false },
    ];
    expect(sortPrioItems(items).map((i) => i.id)).toEqual([3, 1, 2]);
    expect(items[0].id).toBe(2);
  });

  it("keeps creation order for lists built by appending (old stored lists)", () => {
    const items: PrioItem[] = [
      { id: 1, text: "a", priority: 2, done: false },
      { id: 2, text: "b", priority: 3, done: false },
      { id: 3, text: "c", priority: 2, done: false },
    ];
    expect(sortPrioItems(items).map((i) => i.id)).toEqual([2, 1, 3]);
  });
});

describe("renamePrioItem", () => {
  const items: PrioItem[] = [
    { id: 1, text: "alt", priority: 2, done: false },
    { id: 2, text: "andere", priority: 1, done: true },
  ];

  it("renames only the matching item and trims the text", () => {
    const renamed = renamePrioItem(items, 1, "  neu  ");
    expect(renamed.map((i) => i.text)).toEqual(["neu", "andere"]);
    expect(renamed[0]).toMatchObject({ priority: 2, done: false });
    expect(items[0].text).toBe("alt");
  });

  it("ignores empty or whitespace-only text", () => {
    expect(renamePrioItem(items, 1, "   ")).toBe(items);
  });
});

describe("nextPriority / cyclePriority", () => {
  it("cycles Hoch → Mittel → Niedrig → Hoch", () => {
    expect(nextPriority(3)).toBe(2);
    expect(nextPriority(2)).toBe(1);
    expect(nextPriority(1)).toBe(3);
  });

  it("changes only the matching item", () => {
    const items: PrioItem[] = [
      { id: 1, text: "a", priority: 1, done: false },
      { id: 2, text: "b", priority: 1, done: false },
    ];
    expect(cyclePriority(items, 2).map((i) => i.priority)).toEqual([1, 3]);
  });
});

describe("clearDoneItems", () => {
  it("removes done items and keeps the order of the rest", () => {
    const items: PrioItem[] = [
      { id: 1, text: "a", priority: 1, done: true },
      { id: 2, text: "b", priority: 3, done: false },
      { id: 3, text: "c", priority: 2, done: true },
      { id: 4, text: "d", priority: 1, done: false },
    ];
    expect(clearDoneItems(items).map((i) => i.id)).toEqual([2, 4]);
  });
});

const list = (): PrioItem[] => [
  { id: 1, text: "h1", priority: 3, done: false },
  { id: 2, text: "m1", priority: 2, done: false },
  { id: 3, text: "h2", priority: 3, done: true },
  { id: 4, text: "m2", priority: 2, done: false },
  { id: 5, text: "h3", priority: 3, done: false },
];
const shown = (items: PrioItem[]) => sortPrioItems(items).map((i) => i.text);

describe("movePrioItem", () => {
  it("swaps with the neighbour of the same priority, skipping other groups", () => {
    expect(shown(movePrioItem(list(), 3, -1))).toEqual(["h2", "h1", "h3", "m1", "m2"]);
    expect(shown(movePrioItem(list(), 3, 1))).toEqual(["h1", "h3", "h2", "m1", "m2"]);
    expect(shown(movePrioItem(list(), 2, 1))).toEqual(["h1", "h2", "h3", "m2", "m1"]);
  });

  it("does nothing at the edge of the group or for unknown ids", () => {
    const items = list();
    expect(movePrioItem(items, 1, -1)).toBe(items);
    expect(movePrioItem(items, 5, 1)).toBe(items);
    expect(movePrioItem(items, 99, 1)).toBe(items);
  });

  it("does not mutate the input", () => {
    const items = list();
    movePrioItem(items, 3, -1);
    expect(items.map((i) => i.id)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("movePrioItemTo", () => {
  it("moves down and up within a priority", () => {
    expect(shown(movePrioItemTo(list(), 1, 5))).toEqual(["h2", "h3", "h1", "m1", "m2"]);
    expect(shown(movePrioItemTo(list(), 5, 1))).toEqual(["h3", "h1", "h2", "m1", "m2"]);
  });

  it("ignores drops on another priority or on itself", () => {
    const items = list();
    expect(movePrioItemTo(items, 1, 2)).toBe(items);
    expect(movePrioItemTo(items, 1, 1)).toBe(items);
    expect(movePrioItemTo(items, 1, 42)).toBe(items);
  });
});

describe("removePrioItems / restorePrioItems", () => {
  it("restores removed items at their old positions", () => {
    const items = list();
    const { items: rest, removed } = removePrioItems(items, (i) => i.id === 1 || i.id === 4);
    expect(rest.map((i) => i.id)).toEqual([2, 3, 5]);
    expect(restorePrioItems(rest, removed)).toEqual(items);
  });

  it("restores after clearing done items", () => {
    const items = list();
    const { items: rest, removed } = removePrioItems(items, (i) => i.done);
    expect(rest).toEqual(clearDoneItems(items));
    expect(restorePrioItems(rest, removed)).toEqual(items);
  });

  it("gives a fresh id if the old one was reused meanwhile", () => {
    const { items: rest, removed } = removePrioItems(list(), (i) => i.id === 5);
    const withNew = [...rest, { id: nextPrioId(rest), text: "neu", priority: 1 as const, done: false }];
    expect(withNew[4].id).toBe(5);
    const restored = restorePrioItems(withNew, removed);
    const ids = restored.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(restored.find((i) => i.text === "h3")?.id).toBe(6);
  });

  it("clamps positions if the list got shorter", () => {
    const { removed } = removePrioItems(list(), (i) => i.id === 5);
    expect(restorePrioItems([], removed).map((i) => i.text)).toEqual(["h3"]);
  });
});

describe("due dates", () => {
  const today = "2026-12-07"; // a Monday

  it("parseDueDate accepts real dates only", () => {
    expect(parseDueDate("2026-12-24")).toBe("2026-12-24");
    expect(parseDueDate("2028-02-29")).toBe("2028-02-29");
    expect(parseDueDate("2026-02-29")).toBeUndefined();
    expect(parseDueDate("2026-13-01")).toBeUndefined();
    expect(parseDueDate("24.12.2026")).toBeUndefined();
    expect(parseDueDate("")).toBeUndefined();
    expect(parseDueDate(20261224)).toBeUndefined();
  });

  it("localIsoDate uses the local calendar day", () => {
    expect(localIsoDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(localIsoDate(new Date(2026, 11, 31, 0, 1))).toBe("2026-12-31");
  });

  it("daysUntil counts whole days, also across months, years and DST", () => {
    expect(daysUntil("2026-12-07", today)).toBe(0);
    expect(daysUntil("2026-12-06", today)).toBe(-1);
    expect(daysUntil("2027-01-01", today)).toBe(25);
    expect(daysUntil("2026-03-30", "2026-03-28")).toBe(2);
  });

  it("dueLabel speaks German and marks overdue tasks", () => {
    expect(dueLabel("2026-12-07", today)).toEqual({ text: "heute fällig", tone: "today" });
    expect(dueLabel("2026-12-08", today)).toEqual({ text: "morgen", tone: "soon" });
    expect(dueLabel("2026-12-10", today)).toEqual({ text: "Do, 10. Dez.", tone: "soon" });
    expect(dueLabel("2026-12-14", today)).toEqual({ text: "14. Dez.", tone: "later" });
    expect(dueLabel("2027-03-01", today)).toEqual({ text: "1. März 2027", tone: "later" });
    expect(dueLabel("2026-12-06", today)).toEqual({ text: "seit gestern fällig", tone: "overdue" });
    expect(dueLabel("2026-11-30", today)).toEqual({ text: "überfällig seit 30. Nov.", tone: "overdue" });
  });

  it("parsePrioItems keeps valid due dates and drops broken ones (task stays)", () => {
    const raw = JSON.stringify([
      { id: 1, text: "a", priority: 2, done: false, due: "2026-12-24" },
      { id: 2, text: "b", priority: 2, done: false, due: "morgen" },
    ]);
    expect(parsePrioItems(raw)).toEqual([
      { id: 1, text: "a", priority: 2, done: false, due: "2026-12-24" },
      { id: 2, text: "b", priority: 2, done: false },
    ]);
  });

  it("setPrioDue sets and clears the date of one task", () => {
    const items: PrioItem[] = [
      { id: 1, text: "a", priority: 2, done: false },
      { id: 2, text: "b", priority: 2, done: false, due: "2026-12-01" },
    ];
    const set = setPrioDue(items, 1, "2026-12-24");
    expect(set[0]).toEqual({ id: 1, text: "a", priority: 2, done: false, due: "2026-12-24" });
    expect(set[1]).toBe(items[1]);
    expect(setPrioDue(items, 2, "")[1]).toEqual({ id: 2, text: "b", priority: 2, done: false });
    expect("due" in setPrioDue(items, 2, undefined)[1]).toBe(false);
    expect(setPrioDue(items, 2, "2026-02-30")[1]).not.toHaveProperty("due");
  });

  it("countOverdue ignores done tasks and tasks due today", () => {
    const items: PrioItem[] = [
      { id: 1, text: "a", priority: 2, done: false, due: "2026-12-06" },
      { id: 2, text: "b", priority: 2, done: true, due: "2026-12-01" },
      { id: 3, text: "c", priority: 2, done: false, due: today },
      { id: 4, text: "d", priority: 2, done: false },
    ];
    expect(countOverdue(items, today)).toBe(1);
  });
});
