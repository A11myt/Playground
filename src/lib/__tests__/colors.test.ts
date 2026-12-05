import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import tailwindConfig from "../../../tailwind.config";
import { cssVarName, swatchColor, toHex } from "../colors";

describe("cssVarName", () => {
  it("finds the variable in the alpha-aware form", () => {
    expect(cssVarName("rgb(var(--snow-50) / <alpha-value>)")).toBe("--snow-50");
  });
  it("still reads a plain var()", () => {
    expect(cssVarName("var(--futureOrange-500)")).toBe("--futureOrange-500");
  });
  it("returns null for literal colors", () => {
    expect(cssVarName("#ffffff")).toBeNull();
  });
});

describe("toHex", () => {
  it("converts RGB channels", () => {
    expect(toHex("236 239 244")).toBe("#eceff4");
    expect(toHex(" 0 0 0 ")).toBe("#000000");
  });
  it("expands short hex and lowercases", () => {
    expect(toHex("#E84")).toBe("#ee8844");
    expect(toHex("#F66000")).toBe("#f66000");
  });
  it("rejects garbage", () => {
    expect(toHex("")).toBeNull();
    expect(toHex("1 2")).toBeNull();
    expect(toHex("300 0 0")).toBeNull();
  });
});

describe("swatchColor", () => {
  it("makes the swatch opaque", () => {
    expect(swatchColor("rgb(var(--snow-50) / <alpha-value>)")).toBe("rgb(var(--snow-50) / 1)");
  });
});

describe("palette", () => {
  const css = readFileSync(join(__dirname, "../../styles/globals.css"), "utf8");
  const colors = (tailwindConfig.theme?.extend?.colors ?? {}) as Record<string, Record<string, string>>;
  const entries = Object.values(colors).flatMap((scale) => Object.values(scale));

  it("every Tailwind color points to a variable defined as RGB channels", () => {
    expect(entries.length).toBeGreaterThan(50);
    for (const value of entries) {
      expect(value).toMatch(/<alpha-value>/);
      const name = cssVarName(value)!;
      const match = new RegExp(`\\n\\s*${name}:\\s*([^;]+);`).exec(css);
      expect(match, `${name} missing in globals.css`).not.toBeNull();
      expect(toHex(match![1]), `${name} is not "R G B"`).not.toBeNull();
    }
  });
});
