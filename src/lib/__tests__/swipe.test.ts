import { describe, expect, it } from "vitest";
import { detectSwipe, scrolledDuring } from "../swipe";

describe("detectSwipe", () => {
  it("finger up means next tool, down means previous", () => {
    expect(detectSwipe({ dx: 0, dy: -120, dt: 200 })).toEqual({ axis: "y", step: 1 });
    expect(detectSwipe({ dx: 5, dy: 120, dt: 200 })).toEqual({ axis: "y", step: -1 });
  });

  it("finger left means next tool, right means previous", () => {
    expect(detectSwipe({ dx: -120, dy: 10, dt: 200 })).toEqual({ axis: "x", step: 1 });
    expect(detectSwipe({ dx: 120, dy: -10, dt: 200 })).toEqual({ axis: "x", step: -1 });
  });

  it("ignores taps and tiny movements", () => {
    expect(detectSwipe({ dx: 0, dy: 0, dt: 80 })).toBeNull();
    expect(detectSwipe({ dx: 3, dy: -8, dt: 80 })).toBeNull();
  });

  it("accepts a short but fast flick, rejects the same distance when slow", () => {
    expect(detectSwipe({ dx: 0, dy: -40, dt: 60 })).toEqual({ axis: "y", step: 1 });
    expect(detectSwipe({ dx: 0, dy: -40, dt: 400 })).toBeNull();
  });

  it("ignores diagonal gestures", () => {
    expect(detectSwipe({ dx: 100, dy: -90, dt: 200 })).toBeNull();
  });

  it("ignores slow drags (reading while holding the finger down)", () => {
    expect(detectSwipe({ dx: 0, dy: -300, dt: 1500 })).toBeNull();
  });

  it("rejects zero or negative durations", () => {
    expect(detectSwipe({ dx: 0, dy: -100, dt: 0 })).toBeNull();
    expect(detectSwipe({ dx: 0, dy: -100, dt: -5 })).toBeNull();
  });

  it("honours custom options", () => {
    expect(detectSwipe({ dx: 0, dy: -100, dt: 200 }, { minDistance: 150, minFlickVelocity: 10 })).toBeNull();
  });
});

describe("scrolledDuring", () => {
  it("detects a moved scroll area", () => {
    expect(scrolledDuring([[0, 0], [10, 0]], [[0, 0], [40, 0]])).toBe(true);
    expect(scrolledDuring([[0, 0]], [[0, 30]])).toBe(true);
  });

  it("tolerates sub-pixel jitter and unchanged areas", () => {
    expect(scrolledDuring([[100, 0]], [[100.5, 0]])).toBe(false);
    expect(scrolledDuring([], [])).toBe(false);
  });

  it("treats a changed set of areas as scrolled (layout changed mid-gesture)", () => {
    expect(scrolledDuring([[0, 0]], [])).toBe(true);
  });
});
