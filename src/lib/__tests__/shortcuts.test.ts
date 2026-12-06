import { describe, expect, it } from "vitest";
import { keyForTool, toolForKey } from "../shortcuts";

describe("toolForKey", () => {
  it("maps 1–9 directly and 0 to tool 10", () => {
    expect(toolForKey("1", 10)).toBe(1);
    expect(toolForKey("9", 10)).toBe(9);
    expect(toolForKey("0", 10)).toBe(10);
  });

  it("ignores keys for tools that do not exist and non-digit keys", () => {
    expect(toolForKey("0", 9)).toBeNull();
    expect(toolForKey("7", 6)).toBeNull();
    expect(toolForKey("a", 10)).toBeNull();
    expect(toolForKey("10", 12)).toBeNull();
    expect(toolForKey("F1", 10)).toBeNull();
  });
});

describe("keyForTool", () => {
  it("is the inverse of toolForKey", () => {
    for (let n = 1; n <= 10; n++) expect(toolForKey(keyForTool(n)!, 10)).toBe(n);
    expect(keyForTool(11)).toBeNull();
    expect(keyForTool(0)).toBeNull();
  });
});
