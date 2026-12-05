import { describe, expect, it } from "vitest";
import { isDarkTheme, parseStoredTheme } from "../theme";

describe("parseStoredTheme", () => {
  it("keeps explicit choices", () => {
    expect(parseStoredTheme("dark")).toBe("dark");
    expect(parseStoredTheme("light")).toBe("light");
  });
  it("treats missing or unknown values as no choice", () => {
    expect(parseStoredTheme(null)).toBeNull();
    expect(parseStoredTheme(undefined)).toBeNull();
    expect(parseStoredTheme("system")).toBeNull();
    expect(parseStoredTheme("")).toBeNull();
  });
});

describe("isDarkTheme", () => {
  it("follows the system without a stored choice", () => {
    expect(isDarkTheme(null, true)).toBe(true);
    expect(isDarkTheme(null, false)).toBe(false);
  });
  it("lets an explicit choice win over the system", () => {
    expect(isDarkTheme("light", true)).toBe(false);
    expect(isDarkTheme("dark", false)).toBe(true);
  });
});
