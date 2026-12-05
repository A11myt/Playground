import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRIO_ITEMS,
  clearDoneItems,
  cyclePriority,
  nextPriority,
  renamePrioItem,
  nextPrioId,
  parsePrioItems,
  serializePrioItems,
  sortPrioItems,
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
  it("sorts by priority, then by id, without mutating", () => {
    const items: PrioItem[] = [
      { id: 2, text: "low", priority: 1, done: false },
      { id: 3, text: "high b", priority: 3, done: false },
      { id: 1, text: "high a", priority: 3, done: false },
    ];
    expect(sortPrioItems(items).map((i) => i.id)).toEqual([1, 3, 2]);
    expect(items[0].id).toBe(2);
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
