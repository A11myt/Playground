import { describe, expect, it } from "vitest";
import {
  initialIntervalState,
  intervalElapsed,
  intervalPhase,
  intervalTitle,
  intervalTotal,
  isIntervalFinished,
  isValidPlan,
  parseIntervalState,
  pauseInterval,
  planText,
  resetInterval,
  setIntervalPlan,
  startInterval,
} from "../interval";

const S = 1000;
const plan = { work: 40 * S, rest: 20 * S, rounds: 3 };

describe("interval phases", () => {
  it("runs work, rest, …, work without a rest at the end", () => {
    expect(intervalTotal(plan)).toBe(160 * S);
    expect(intervalPhase(plan, 0)).toEqual({ kind: "work", round: 1, remaining: 40 * S, index: 0 });
    expect(intervalPhase(plan, 45 * S)).toEqual({ kind: "rest", round: 1, remaining: 15 * S, index: 1 });
    expect(intervalPhase(plan, 60 * S)).toEqual({ kind: "work", round: 2, remaining: 40 * S, index: 2 });
    expect(intervalPhase(plan, 159 * S)).toMatchObject({ kind: "work", round: 3, remaining: S });
    expect(intervalPhase(plan, 160 * S)).toMatchObject({ kind: "done", round: 3, remaining: 0 });
  });

  it("skips rest phases when rest is 0", () => {
    const noRest = { work: 10 * S, rest: 0, rounds: 2 };
    expect(intervalPhase(noRest, 10 * S)).toMatchObject({ kind: "work", round: 2, index: 2 });
  });
});

describe("interval clock", () => {
  it("starts, pauses, finishes and starts over", () => {
    let s = startInterval(setIntervalPlan(plan), 1000);
    expect(intervalElapsed(s, 11_000)).toBe(10 * S);
    s = pauseInterval(s, 11_000);
    expect(intervalElapsed(s, 99_000)).toBe(10 * S);
    s = startInterval(s, 100_000);
    expect(isIntervalFinished(s, 100_000 + 149 * S)).toBe(false);
    expect(isIntervalFinished(s, 100_000 + 150 * S)).toBe(true);
    expect(intervalElapsed(s, 999_999)).toBe(160 * S);
    s = pauseInterval(s, 999_999);
    expect(startInterval(s, 5).elapsed).toBe(0);
    expect(resetInterval(s)).toEqual({ plan, elapsed: 0, startAt: null });
  });

  it("shows phase, round and time in the tab title only while running", () => {
    const s = startInterval(setIntervalPlan(plan), 0);
    expect(intervalTitle(s, 65 * S)).toBe("🔁 Arbeit 2/3 0:35");
    expect(intervalTitle(s, 45 * S)).toBe("🔁 Pause 1/3 0:15");
    expect(intervalTitle(pauseInterval(s, 5), 10)).toBeNull();
    expect(planText(plan)).toBe("0:40 / 0:20 × 3");
  });
});

describe("interval plans and storage", () => {
  it("validates plans", () => {
    expect(isValidPlan(plan)).toBe(true);
    expect(isValidPlan({ ...plan, work: 0 })).toBe(false);
    expect(isValidPlan({ ...plan, rest: -1 })).toBe(false);
    expect(isValidPlan({ ...plan, rounds: 0 })).toBe(false);
    expect(isValidPlan({ ...plan, rounds: 1.5 })).toBe(false);
    expect(isValidPlan({ ...plan, rounds: 100 })).toBe(false);
  });

  it("round-trips and falls back for broken data", () => {
    const s = { plan, elapsed: 5, startAt: 77 };
    expect(parseIntervalState(JSON.stringify(s))).toEqual(s);
    expect(parseIntervalState(null)).toEqual(initialIntervalState);
    expect(parseIntervalState("{x")).toEqual(initialIntervalState);
    expect(parseIntervalState(JSON.stringify({ plan: { work: "a" } }))).toEqual(initialIntervalState);
    expect(parseIntervalState(JSON.stringify({ plan, elapsed: 1e9, startAt: "x" }))).toEqual({ plan, elapsed: 160 * S, startAt: null });
  });
});
