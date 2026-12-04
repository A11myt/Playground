import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRIO_ITEMS,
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
