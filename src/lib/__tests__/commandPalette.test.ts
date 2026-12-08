import { describe, expect, it } from "vitest";
import {
  RECENT_LIMIT,
  isPaletteShortcut,
  moveSelection,
  normalize,
  parseRecent,
  rememberRecent,
  searchEntries,
  withRecentFirst,
  type PaletteEntry,
} from "../commandPalette";

const tools: PaletteEntry[] = [
  { id: "1", title: "Übersicht", badge: "1", keywords: ["start"] },
  { id: "2", title: "Text Cutter", badge: "2", keywords: ["json", "leerzeichen"] },
  { id: "3", title: "Prio List", badge: "3", keywords: ["aufgaben", "todo"] },
  { id: "5", title: "Calculator", badge: "5", keywords: ["rechner"], hint: "Taschenrechner mit Kettenrechnung" },
  { id: "6", title: "Pizza Calc", badge: "6", keywords: ["pizza", "preis"] },
  { id: "10", title: "Timer", badge: "0", keywords: ["countdown", "stoppuhr", "pomodoro"] },
];
const ids = (q: string) => searchEntries(tools, q).map((e) => e.id);

describe("normalize", () => {
  it("folds case, umlauts and punctuation", () => {
    expect(normalize("  Übersicht – Größe!")).toBe("uebersicht groesse");
    expect(normalize("Café")).toBe("cafe");
  });
});

describe("searchEntries", () => {
  it("keeps the order for an empty query", () => {
    expect(ids("")).toEqual(["1", "2", "3", "5", "6", "10"]);
  });
  it("finds by title prefix, umlauts written out or not", () => {
    expect(ids("ueber")[0]).toBe("1");
    expect(ids("über")[0]).toBe("1");
    expect(ids("calc")).toEqual(["5", "6"]);
  });
  it("finds by keyword and hint", () => {
    expect(ids("todo")).toEqual(["3"]);
    expect(ids("pomodoro")).toEqual(["10"]);
    expect(ids("kettenrechnung")).toEqual(["5"]);
  });
  it("requires every word to match", () => {
    expect(ids("pizza calc")).toEqual(["6"]);
    expect(ids("pizza todo")).toEqual([]);
  });
  it("matches initials and subsequences in the title", () => {
    expect(ids("pc")[0]).toBe("6");
    expect(ids("pzc")).toEqual(["6"]);
  });
  it("finds a tool by its key", () => {
    expect(ids("0")[0]).toBe("10");
    expect(ids("5")[0]).toBe("5");
  });
  it("returns nothing for gibberish", () => {
    expect(ids("xyzzy")).toEqual([]);
  });
});

describe("moveSelection", () => {
  it("wraps around", () => {
    expect(moveSelection(0, -1, 3)).toBe(2);
    expect(moveSelection(2, 1, 3)).toBe(0);
    expect(moveSelection(1, 1, 3)).toBe(2);
    expect(moveSelection(0, 1, 0)).toBe(0);
  });
});

describe("isPaletteShortcut", () => {
  const key = (k: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods });
  it("opens with Strg+K and ⌘K, also while typing", () => {
    expect(isPaletteShortcut(key("k", { ctrlKey: true }), true)).toBe(true);
    expect(isPaletteShortcut(key("K", { metaKey: true }), false)).toBe(true);
  });
  it("opens with / only while not typing", () => {
    expect(isPaletteShortcut(key("/"), false)).toBe(true);
    expect(isPaletteShortcut(key("/"), true)).toBe(false);
    expect(isPaletteShortcut(key("k"), false)).toBe(false);
  });
});

describe("recently used", () => {
  const entries = [
    { id: "tool:1", title: "Übersicht" },
    { id: "place:kiel", title: "Wetter in Kiel" },
    { id: "place:bonn", title: "Wetter in Bonn" },
  ];
  it("remembers newest first without duplicates and with a limit", () => {
    let recent: string[] = [];
    for (const id of ["a", "b", "a", "c", "d", "e", "f"]) recent = rememberRecent(recent, id);
    expect(recent).toEqual(["f", "e", "d", "c", "a"]);
    expect(recent).toHaveLength(RECENT_LIMIT);
  });
  it("parses only sane stored lists", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("{nope")).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["a", 3, "", "a", "b"]')).toEqual(["a", "b"]);
  });
  it("puts recent entries first and lets them win equal matches", () => {
    const ordered = withRecentFirst(entries, ["place:bonn", "gone"]);
    expect(ordered.map((e) => e.id)).toEqual(["place:bonn", "tool:1", "place:kiel"]);
    expect(ordered[0].recent).toBe(true);
    expect(ordered[1].recent).toBeUndefined();
    // "wetter" matches both places equally well: the recent one wins.
    expect(searchEntries(withRecentFirst(entries, []), "wetter")[0].id).toBe("place:kiel");
    expect(searchEntries(withRecentFirst(entries, ["place:bonn"]), "wetter")[0].id).toBe("place:bonn");
  });
});
