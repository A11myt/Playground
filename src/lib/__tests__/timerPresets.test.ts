import { describe, expect, it } from "vitest";
import { MAX_COUNTDOWN_MS } from "../timer";
import { MAX_PRESETS, mergePresets, parseTimerPresets, presetIndex, presetText, removePreset, togglePreset } from "../timerPresets";

const MIN = 60_000;
const tee = { label: "Tee", duration: 4 * MIN };

describe("timer presets", () => {
  it("toggles a preset on and off, ignoring case and extra spaces", () => {
    const on = togglePreset([], { label: "  Tee  ", duration: 4 * MIN });
    expect(on).toEqual([tee]);
    expect(presetIndex(on, { label: "tee", duration: 4 * MIN })).toBe(0);
    expect(presetIndex(on, { label: "Tee", duration: 5 * MIN })).toBe(-1);
    expect(togglePreset(on, { label: "TEE ", duration: 4 * MIN })).toEqual([]);
  });

  it("stops at MAX_PRESETS and rejects impossible durations", () => {
    let list: ReturnType<typeof togglePreset> = [];
    for (let i = 1; i <= MAX_PRESETS + 2; i++) list = togglePreset(list, { label: "", duration: i * MIN });
    expect(list).toHaveLength(MAX_PRESETS);
    expect(togglePreset([], { label: "x", duration: 0 })).toEqual([]);
    expect(togglePreset([], { label: "x", duration: MAX_COUNTDOWN_MS + 1 })).toEqual([]);
  });

  it("formats and removes presets", () => {
    expect(presetText(tee)).toBe("Tee · 4:00");
    expect(presetText({ label: "", duration: 90_000 })).toBe("1:30");
    expect(removePreset([tee, { label: "", duration: MIN }], 0)).toEqual([{ label: "", duration: MIN }]);
  });

  it("merges only new presets, mine first", () => {
    const eggs = { label: "Eier", duration: 7 * MIN };
    expect(mergePresets([tee], [{ label: "tee", duration: 4 * MIN }, eggs])).toEqual({ presets: [tee, eggs], added: 1 });
  });

  it("parses stored presets and skips broken entries", () => {
    expect(parseTimerPresets(null)).toEqual([]);
    expect(parseTimerPresets("{nope")).toBeNull();
    expect(parseTimerPresets('{"a":1}')).toBeNull();
    expect(parseTimerPresets(JSON.stringify([tee, tee, { duration: -1 }, { label: 3, duration: MIN }, "x"]))).toEqual([
      tee,
      { label: "", duration: MIN },
    ]);
  });
});
