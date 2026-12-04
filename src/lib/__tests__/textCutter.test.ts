import { describe, expect, it } from "vitest";
import { cutText } from "../textCutter";

describe("cutText", () => {
  it("removes whitespace outside quotes", () => {
    expect(cutText('a b "c d" e')).toBe('ab"c d"e');
  });

  it("removes tabs and newlines too", () => {
    expect(cutText('{\n\t"key": "a value"\n}')).toBe('{"key":"a value"}');
  });

  it("keeps text after an unclosed quote", () => {
    expect(cutText('x = "open quote')).toBe('x="open quote');
  });

  it("handles empty input", () => {
    expect(cutText("")).toBe("");
  });
});
