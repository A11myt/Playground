import { describe, expect, it } from "vitest";
import { contentEntries } from "../paletteContent";
import { searchEntries } from "../commandPalette";
import { addTimer, initialTimerState, startCountdown, startCountdownFromOutside, updateTimer, MAX_TIMERS, type TimerState } from "../timer";

const MIN = 60_000;
const storage = (data: Record<string, unknown>) => ({
  getItem: (key: string) => (key in data ? JSON.stringify(data[key]) : null),
});

describe("startCountdownFromOutside", () => {
  it("uses the idle shown countdown and switches to the countdown tab", () => {
    const state: TimerState = { ...initialTimerState, mode: "stopwatch" };
    const next = startCountdownFromOutside(state, 4 * MIN, "Tee", 1000)!;
    expect(next.timers).toHaveLength(1);
    expect(next.timers[0]).toMatchObject({ label: "Tee", countdown: { duration: 4 * MIN, endAt: 1000 + 4 * MIN } });
    expect(next.mode).toBe("countdown");
  });

  it("adds a second timer when the shown one runs", () => {
    const running = updateTimer(initialTimerState, 1, (c) => startCountdown(c, 0));
    const next = startCountdownFromOutside(running, 7 * MIN, "Eier", 1000)!;
    expect(next.timers).toHaveLength(2);
    expect(next.timers[0].countdown.endAt).toBe(5 * MIN); // untouched
    expect(next.activeId).toBe(next.timers[1].id);
    expect(next.timers[1].label).toBe("Eier");
  });

  it("never overwrites a paused countdown with time left", () => {
    const paused = updateTimer(initialTimerState, 1, (c) => ({ ...c, remaining: 2 * MIN }));
    const next = startCountdownFromOutside(paused, MIN, "", 0)!;
    expect(next.timers).toHaveLength(2);
    expect(next.timers[0].countdown.remaining).toBe(2 * MIN);
  });

  it("returns null when all timers are busy", () => {
    let state = initialTimerState;
    for (let i = 1; i < MAX_TIMERS; i++) state = addTimer(state, MIN);
    for (const t of state.timers) state = updateTimer(state, t.id, (c) => startCountdown(c, 0));
    expect(startCountdownFromOutside(state, MIN, "", 1000)).toBeNull();
  });
});

describe("contentEntries", () => {
  const now = new Date(2026, 11, 8, 12, 0, 0);
  const data = {
    "timer.presets": [{ label: "Tee", duration: 4 * MIN }],
    "weather.favorites": [{ name: "Berlin", detail: "Deutschland", latitude: 52.52, longitude: 13.41 }],
    "prioList.items": [
      { id: 1, text: "Milch kaufen", priority: 3, done: false, due: "2026-12-08" },
      { id: 2, text: "Erledigtes", priority: 1, done: true },
    ],
    "timer.state": {
      ...initialTimerState,
      timers: [{ id: 1, label: "Nudeln", countdown: { duration: 9 * MIN, remaining: 9 * MIN, endAt: now.getTime() + 3 * MIN } }],
    },
  };

  it("lists running timers, templates, places and open tasks", () => {
    const entries = contentEntries(storage(data), now);
    expect(entries.map((e) => e.title)).toEqual(["Nudeln: noch 3:00", "Tee · 4:00 starten", "Wetter in Berlin", "Milch kaufen"]);
    expect(entries[3].hint).toBe("Aufgabe · Hoch · heute fällig");
    expect(entries[1].action).toEqual({ kind: "timer-start", duration: 4 * MIN, label: "Tee" });
  });

  it("shows tasks only while searching", () => {
    const entries = contentEntries(storage(data), now);
    expect(searchEntries(entries, "").map((e) => e.id)).not.toContain("task:1");
    expect(searchEntries(entries, "milch").map((e) => e.id)).toEqual(["task:1"]);
    expect(searchEntries(entries, "berlin")[0].id).toBe("place:52.52,13.41");
    expect(searchEntries(entries, "tee")[0].action.kind).toBe("timer-start");
  });

  it("copes with empty or broken storage", () => {
    expect(contentEntries(storage({}), now)).toEqual([]);
    expect(contentEntries({ getItem: () => "{kaputt" }, now)).toEqual([]);
    expect(contentEntries({ getItem: () => { throw new Error("blocked"); } }, now)).toEqual([]);
  });
});
