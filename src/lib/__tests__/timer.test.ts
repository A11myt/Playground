import { describe, expect, it } from "vitest";
import {
  MAX_COUNTDOWN_MS,
  MAX_LAPS,
  addToCountdown,
  countdownRemaining,
  formatDuration,
  formatStopwatch,
  initialTimerState,
  isCountdownDone,
  lapSplits,
  lapStopwatch,
  parseDuration,
  parseTimerState,
  pauseCountdown,
  resetCountdown,
  resetStopwatch,
  setCountdown,
  startCountdown,
  startStopwatch,
  stopStopwatch,
  stopwatchElapsed,
  timerKeyAction,
  timerTitle,
} from "../timer";

const MIN = 60_000;

describe("parseDuration", () => {
  it("reads plain numbers as minutes, with comma or dot", () => {
    expect(parseDuration("5")).toBe(5 * MIN);
    expect(parseDuration(" 1,5 ")).toBe(90_000);
    expect(parseDuration("0.5")).toBe(30_000);
  });

  it("reads m:ss and h:mm:ss", () => {
    expect(parseDuration("2:30")).toBe(150_000);
    expect(parseDuration("0:05")).toBe(5_000);
    expect(parseDuration("1:00:00")).toBe(60 * MIN);
    expect(parseDuration("1:02:03")).toBe(3_723_000);
  });

  it("rejects empty, zero, malformed and too long input", () => {
    for (const bad of ["", "  ", "0", "0:00", "abc", "5m", "1:2:3:4", "1:60", "-3", ":30", "25:00:00"]) {
      expect(parseDuration(bad), bad).toBeNull();
    }
    expect(parseDuration("24:00:00")).toBe(MAX_COUNTDOWN_MS);
  });
});

describe("formatDuration / formatStopwatch", () => {
  it("formats minutes and hours", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65_000)).toBe("1:05");
    expect(formatDuration(3_723_000)).toBe("1:02:03");
  });

  it("rounds countdowns up so 0:00 only shows at the end", () => {
    expect(formatDuration(59_001, "up")).toBe("1:00");
    expect(formatDuration(1, "up")).toBe("0:01");
    expect(formatDuration(59_999)).toBe("0:59");
    expect(formatDuration(-5, "up")).toBe("0:00");
  });

  it("shows hundredths for the stopwatch", () => {
    expect(formatStopwatch(0)).toBe("0:00.00");
    expect(formatStopwatch(83_456)).toBe("1:23.45");
    expect(formatStopwatch(3_723_999)).toBe("1:02:03.99");
  });
});

describe("countdown", () => {
  const c = setCountdown(MIN);

  it("runs from timestamps and can be paused and resumed", () => {
    const running = startCountdown(c, 1000);
    expect(countdownRemaining(running, 1000)).toBe(MIN);
    expect(countdownRemaining(running, 21_000)).toBe(40_000);

    const paused = pauseCountdown(running, 21_000);
    expect(paused.endAt).toBeNull();
    expect(countdownRemaining(paused, 999_999)).toBe(40_000);

    const resumed = startCountdown(paused, 100_000);
    expect(countdownRemaining(resumed, 140_000)).toBe(0);
    expect(isCountdownDone(resumed, 140_000)).toBe(true);
    expect(countdownRemaining(resumed, 200_000)).toBe(0);
  });

  it("starts a finished countdown over and resets to the set duration", () => {
    const done = pauseCountdown(startCountdown(c, 0), MIN + 5);
    expect(done.remaining).toBe(0);
    expect(countdownRemaining(startCountdown(done, 0), 0)).toBe(MIN);
    expect(resetCountdown(done)).toEqual({ duration: MIN, remaining: MIN, endAt: null });
  });

  it("ignores start/pause when already in that state", () => {
    const running = startCountdown(c, 0);
    expect(startCountdown(running, 500)).toBe(running);
    expect(pauseCountdown(c, 500)).toBe(c);
    expect(startCountdown(setCountdown(0), 0).endAt).toBeNull();
  });

  it("adds time while running or paused, capped at 24 h", () => {
    const running = addToCountdown(startCountdown(c, 0), MIN, 30_000);
    expect(countdownRemaining(running, 30_000)).toBe(90_000);
    expect(addToCountdown(c, MIN, 0)).toMatchObject({ remaining: 2 * MIN, endAt: null });
    expect(addToCountdown(setCountdown(MAX_COUNTDOWN_MS), MIN, 0).remaining).toBe(MAX_COUNTDOWN_MS);
  });
});

describe("stopwatch", () => {
  it("measures across start/stop and records laps", () => {
    let s = startStopwatch(resetStopwatch(), 1000);
    s = lapStopwatch(s, 3000);
    s = stopStopwatch(s, 4000);
    expect(stopwatchElapsed(s, 99_999)).toBe(3000);
    expect(lapStopwatch(s, 5000)).toBe(s); // no laps while stopped

    s = startStopwatch(s, 10_000);
    expect(stopwatchElapsed(s, 12_000)).toBe(5000);
    s = lapStopwatch(s, 12_500);
    expect(s.laps).toEqual([2000, 5500]);
    expect(lapSplits(s.laps)).toEqual([2000, 3500]);
  });

  it("caps the number of laps", () => {
    let s = startStopwatch(resetStopwatch(), 0);
    for (let i = 1; i <= MAX_LAPS + 5; i++) s = lapStopwatch(s, i);
    expect(s.laps).toHaveLength(MAX_LAPS);
  });
});

describe("parseTimerState", () => {
  it("round-trips a valid state", () => {
    const state = {
      mode: "stopwatch" as const,
      countdown: { duration: MIN, remaining: 30_000, endAt: 123 },
      stopwatch: { elapsed: 10, startAt: null, laps: [5, 10] },
    };
    expect(parseTimerState(JSON.stringify(state))).toEqual(state);
  });

  it("falls back to the initial state for missing or broken data", () => {
    expect(parseTimerState(null)).toEqual(initialTimerState);
    expect(parseTimerState("{nope")).toEqual(initialTimerState);
    expect(parseTimerState("42")).toEqual(initialTimerState);
    const partial = parseTimerState(JSON.stringify({ mode: "x", countdown: { duration: -1 }, stopwatch: { elapsed: 5, startAt: null, laps: [1, "a", 3] } }));
    expect(partial.mode).toBe("countdown");
    expect(partial.countdown).toEqual(initialTimerState.countdown);
    expect(partial.stopwatch.laps).toEqual([1, 3]);
  });
});

describe("timerTitle", () => {
  const base = initialTimerState;

  it("is null while nothing runs", () => {
    expect(timerTitle(base, 0, false)).toBeNull();
  });

  it("shows the countdown, rounded up", () => {
    const state = { ...base, countdown: startCountdown(setCountdown(5 * 60_000), 0) };
    expect(timerTitle(state, 500, false)).toBe("⏳ 5:00");
    expect(timerTitle(state, 60_000, false)).toBe("⏳ 4:00");
  });

  it("shows the stopwatch, rounded down", () => {
    const state = { ...base, stopwatch: startStopwatch(resetStopwatch(), 0) };
    expect(timerTitle(state, 83_900, false)).toBe("⏱ 1:23");
  });

  it("prefers the countdown when both run", () => {
    const state = {
      ...base,
      countdown: startCountdown(setCountdown(60_000), 0),
      stopwatch: startStopwatch(resetStopwatch(), 0),
    };
    expect(timerTitle(state, 10_000, false)).toBe("⏳ 0:50");
  });

  it("says when the alarm rang, but not for a countdown that only ran out while closed", () => {
    const done = { ...base, countdown: pauseCountdown(startCountdown(setCountdown(1000), 0), 2000) };
    expect(timerTitle(done, 2000, true)).toBe("⏰ Zeit abgelaufen!");
    expect(timerTitle(done, 2000, false)).toBeNull();
  });
});

describe("timerKeyAction", () => {
  it("maps space and R in both modes", () => {
    for (const mode of ["countdown", "stopwatch"] as const) {
      expect(timerKeyAction(" ", mode)).toBe("toggle");
      expect(timerKeyAction("r", mode)).toBe("reset");
      expect(timerKeyAction("R", mode)).toBe("reset");
    }
  });

  it("only offers lap for the stopwatch and +1 min for the countdown", () => {
    expect(timerKeyAction("l", "stopwatch")).toBe("lap");
    expect(timerKeyAction("l", "countdown")).toBeNull();
    expect(timerKeyAction("+", "countdown")).toBe("addMinute");
    expect(timerKeyAction("+", "stopwatch")).toBeNull();
  });

  it("ignores other keys (digits stay tool shortcuts)", () => {
    expect(timerKeyAction("5", "countdown")).toBeNull();
    expect(timerKeyAction("Enter", "stopwatch")).toBeNull();
  });
});
