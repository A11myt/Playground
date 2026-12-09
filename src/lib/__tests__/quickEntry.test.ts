import { describe, expect, it } from "vitest";
import { parseDueWord, parseQuickEntry } from "../quickEntry";

// Tuesday, 8 Dec 2026, noon local time
const now = new Date(2026, 11, 8, 12, 0, 0);
const MIN = 60_000;

describe("parseQuickEntry: timer", () => {
  it("reads duration and optional name", () => {
    expect(parseQuickEntry("t 5", now)).toEqual({ kind: "timer", duration: 5 * MIN, label: "" });
    expect(parseQuickEntry("t 2:30 Tee", now)).toEqual({ kind: "timer", duration: 150_000, label: "Tee" });
    expect(parseQuickEntry("  Timer 1,5   grüner  Tee ", now)).toEqual({ kind: "timer", duration: 90_000, label: "grüner Tee" });
  });
  it("leaves searches alone", () => {
    expect(parseQuickEntry("t", now)).toBeNull();
    expect(parseQuickEntry("t cutter", now)).toBeNull();
    expect(parseQuickEntry("timer", now)).toBeNull();
    expect(parseQuickEntry("tee", now)).toBeNull();
  });
  it("flags durations that are numbers but invalid", () => {
    expect(parseQuickEntry("t 0", now)?.kind).toBe("invalid");
    expect(parseQuickEntry("t 25:00:00", now)?.kind).toBe("invalid");
  });
});

describe("parseQuickEntry: task", () => {
  it("defaults to medium priority without date", () => {
    expect(parseQuickEntry("+ Milch kaufen", now)).toEqual({ kind: "task", text: "Milch kaufen", priority: 2 });
    expect(parseQuickEntry("+Milch", now)).toEqual({ kind: "task", text: "Milch", priority: 2 });
  });
  it("reads priority and due markers anywhere", () => {
    expect(parseQuickEntry("+ Milch !hoch kaufen @morgen", now)).toEqual({ kind: "task", text: "Milch kaufen", priority: 3, due: "2026-12-09" });
    expect(parseQuickEntry("+ !n Steuer @24.12.", now)).toEqual({ kind: "task", text: "Steuer", priority: 1, due: "2026-12-24" });
  });
  it("keeps unknown ! words and lone markers as text", () => {
    expect(parseQuickEntry("+ Hallo! !wichtig", now)).toEqual({ kind: "task", text: "Hallo! !wichtig", priority: 2 });
    expect(parseQuickEntry("+ a @ b", now)).toEqual({ kind: "task", text: "a @ b", priority: 2 });
  });
  it("explains what is missing or wrong", () => {
    expect(parseQuickEntry("+", now)?.kind).toBe("invalid");
    expect(parseQuickEntry("+ !hoch", now)?.kind).toBe("invalid");
    expect(parseQuickEntry("+ Milch @irgendwann", now)?.kind).toBe("invalid");
  });
});

describe("parseDueWord", () => {
  it("knows relative days and weekdays (today counts)", () => {
    expect(parseDueWord("heute", now)).toBe("2026-12-08");
    expect(parseDueWord("übermorgen", now)).toBe("2026-12-10");
    expect(parseDueWord("di", now)).toBe("2026-12-08");
    expect(parseDueWord("Mo", now)).toBe("2026-12-14");
    expect(parseDueWord("freitag", now)).toBe("2026-12-11");
  });
  it("reads dates, without year the next such day", () => {
    expect(parseDueWord("24.12.", now)).toBe("2026-12-24");
    expect(parseDueWord("5.1.", now)).toBe("2027-01-05");
    expect(parseDueWord("1.3.2028", now)).toBe("2028-03-01");
    expect(parseDueWord("2026-12-31", now)).toBe("2026-12-31");
    expect(parseDueWord("30.2.", now)).toBeUndefined();
    expect(parseDueWord("bald", now)).toBeUndefined();
  });
});
