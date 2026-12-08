import { describe, expect, it } from "vitest";
import {
  ALARM_REPEAT_MS,
  alarmStep,
  alarmText,
  defaultTimerSettings,
  notifySupport,
  parseTimerSettings,
  repeatText,
  startAlarm,
} from "../alarm";
import { DATA_AREAS } from "../backup";

const area = (id: string) => DATA_AREAS.find((a) => a.id === id)!;

describe("alarm", () => {
  it("rings again every few seconds until the repeat time is over", () => {
    const alarm = startAlarm("Tee abgelaufen", 1000);
    expect(alarmStep(alarm, 60_000, 1000 + ALARM_REPEAT_MS - 1)).toBe("wait");
    expect(alarmStep(alarm, 60_000, 1000 + ALARM_REPEAT_MS)).toBe("ring");
    const later = { ...alarm, lastRing: 1000 + 56_000 };
    // No new ring that would be cut off by the end of the repeat time.
    expect(alarmStep(later, 60_000, 1000 + 59_000)).toBe("wait");
    expect(alarmStep(later, 60_000, 1000 + 60_000)).toBe("stop");
  });

  it("rings only once with repeat 0", () => {
    expect(alarmStep(startAlarm("x", 0), 0, 0)).toBe("stop");
  });

  it("names what rang", () => {
    expect(alarmText(["Nudeln"])).toBe("Nudeln abgelaufen");
    expect(alarmText([""])).toBe("Zeit abgelaufen");
    expect(alarmText(["Tee", ""])).toBe("2 Timer abgelaufen");
  });

  it("parses settings and falls back for unknown values", () => {
    expect(parseTimerSettings(null)).toEqual(defaultTimerSettings);
    expect(parseTimerSettings("nope")).toEqual(defaultTimerSettings);
    expect(parseTimerSettings('{"alarmRepeat":30000,"notify":true}')).toEqual({ alarmRepeat: 30_000, notify: true, keepAwake: false });
    expect(parseTimerSettings('{"keepAwake":true}').keepAwake).toBe(true);
    expect(parseTimerSettings('{"alarmRepeat":12345,"notify":"yes"}')).toEqual(defaultTimerSettings);
    expect([0, 30_000, 60_000, 180_000].map(repeatText)).toEqual(["einmal", "30 s", "1 min", "3 min"]);
  });

  it("knows when notifications can work", () => {
    expect(notifySupport({ secure: false, hasApi: true, permission: "granted" })).toBe("insecure");
    expect(notifySupport({ secure: true, hasApi: false })).toBe("unsupported");
    expect(notifySupport({ secure: true, hasApi: true, permission: "granted" })).toBe("ok");
    expect(notifySupport({ secure: true, hasApi: true, permission: "denied" })).toBe("denied");
    expect(notifySupport({ secure: true, hasApi: true, permission: "default" })).toBe("default");
  });

  it("is part of the timer backup", () => {
    const timer = area("timer");
    expect(timer.keys).toContain("timer.settings");
    expect(timer.summarize({ "timer.settings": '{"alarmRepeat":0,"notify":true,"keepAwake":true}' })).toBe(
      "Countdown 5:00, Alarm einmal, Benachrichtigung an, Bildschirm bleibt an",
    );
  });
});
