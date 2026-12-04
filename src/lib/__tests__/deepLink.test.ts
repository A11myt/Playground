import { describe, expect, it } from "vitest";
import { hashForTool, toolFromHash, toolSlug } from "../deepLink";

const tools = [
  { number: 1, name: "Übersicht" },
  { number: 2, name: "Text Cutter" },
  { number: 5, name: "Calculator" },
  { number: 6, name: "Pizza Calc" },
];

describe("toolSlug", () => {
  it("lowercases, replaces umlauts and joins words with dashes", () => {
    expect(toolSlug("Pizza Calc")).toBe("pizza-calc");
    expect(toolSlug("Übersicht")).toBe("uebersicht");
    expect(toolSlug("  Scroll  Animation! ")).toBe("scroll-animation");
  });
});

describe("toolFromHash", () => {
  it("returns null for an empty hash", () => {
    expect(toolFromHash("", tools)).toBeNull();
    expect(toolFromHash("#", tools)).toBeNull();
  });

  it("resolves slugs, case-insensitive", () => {
    expect(toolFromHash("#calculator", tools)).toBe(5);
    expect(toolFromHash("#Pizza-Calc", tools)).toBe(6);
    expect(toolFromHash("#%C3%9Cbersicht", tools)).toBe(1);
  });

  it("resolves numbers", () => {
    expect(toolFromHash("#6", tools)).toBe(6);
  });

  it("returns null for unknown slugs and numbers", () => {
    expect(toolFromHash("#weather", tools)).toBeNull();
    expect(toolFromHash("#3", tools)).toBeNull();
    expect(toolFromHash("#%E0%A4%A", tools)).toBeNull();
  });
});

describe("hashForTool", () => {
  it("builds a slug hash and leaves the first page without hash", () => {
    expect(hashForTool(6, tools)).toBe("#pizza-calc");
    expect(hashForTool(1, tools)).toBe("");
    expect(hashForTool(99, tools)).toBe("");
  });

  it("round-trips through toolFromHash", () => {
    for (const t of tools.slice(1)) {
      expect(toolFromHash(hashForTool(t.number, tools), tools)).toBe(t.number);
    }
  });
});
