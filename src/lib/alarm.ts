/**
 * Alarm that keeps ringing until it is switched off ("Alarm aus") or a set
 * time has passed, plus the Timer's alarm settings. No React here: the
 * Timer calls `alarmStep` on every tick.
 */

export const TIMER_SETTINGS_KEY = "timer.settings";
/** Gap between two rings of the same alarm (one ring is ~1.3 s of beeps). */
export const ALARM_REPEAT_MS = 4000;
/** Choices for "Alarm wiederholen" in ms; 0 = ring once. */
export const ALARM_REPEAT_CHOICES = [0, 30_000, 60_000, 180_000] as const;
export const DEFAULT_ALARM_REPEAT = 60_000;

export interface TimerSettings {
  /** How long a ringing alarm repeats (ms, one of ALARM_REPEAT_CHOICES). */
  alarmRepeat: number;
  /** Show a browser notification when an alarm starts in a hidden tab. */
  notify: boolean;
  /** Keep the screen on while a countdown or interval runs (phone in the kitchen). */
  keepAwake: boolean;
}

export const defaultTimerSettings: TimerSettings = { alarmRepeat: DEFAULT_ALARM_REPEAT, notify: false, keepAwake: false };

export function parseTimerSettings(raw: string | null): TimerSettings {
  if (raw === null) return defaultTimerSettings;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return defaultTimerSettings;
  }
  if (typeof data !== "object" || data === null) return defaultTimerSettings;
  const { alarmRepeat, notify, keepAwake } = data as Record<string, unknown>;
  return {
    alarmRepeat: (ALARM_REPEAT_CHOICES as readonly unknown[]).includes(alarmRepeat) ? (alarmRepeat as number) : DEFAULT_ALARM_REPEAT,
    notify: notify === true,
    keepAwake: keepAwake === true,
  };
}

/** "einmal", "30 s", "1 min", "3 min". */
export function repeatText(ms: number): string {
  if (ms <= 0) return "einmal";
  return ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`;
}

/** A ringing alarm: when it started and when it rang last. */
export interface Alarm {
  since: number;
  lastRing: number;
  /** What rang, for the "Alarm aus" bar and the notification ("Nudeln"). */
  text: string;
}

/** Starts (or restarts, when something else ends) a ringing alarm; the caller rings right away. */
export function startAlarm(text: string, now: number): Alarm {
  return { since: now, lastRing: now, text };
}

/**
 * What to do on a tick:
 * - "ring": ring again (and remember `lastRing = now`),
 * - "stop": the repeat time is over, the alarm goes quiet by itself,
 * - "wait": nothing yet.
 */
export function alarmStep(alarm: Alarm, repeatMs: number, now: number): "ring" | "stop" | "wait" {
  if (now - alarm.since >= repeatMs) return "stop";
  // The last ring must also fit into the repeat time, so "30 s" doesn't
  // start a ring at 29.9 s.
  if (now - alarm.lastRing >= ALARM_REPEAT_MS && now - alarm.since + ALARM_REPEAT_MS / 2 <= repeatMs) return "ring";
  return "wait";
}

/** Text for the alarm bar and the notification: "Nudeln abgelaufen", "2 Timer abgelaufen". */
export function alarmText(names: readonly string[]): string {
  if (names.length > 1) return `${names.length} Timer abgelaufen`;
  return names.length === 1 && names[0] ? `${names[0]} abgelaufen` : "Zeit abgelaufen";
}

export type NotifySupport = "ok" | "unsupported" | "insecure" | "denied" | "default";

/**
 * Whether notifications can be shown here. Browsers only offer them on
 * HTTPS (or localhost), so the plain-HTTP address in the home network says
 * "insecure" instead of silently doing nothing.
 */
export function notifySupport(env: { secure: boolean; hasApi: boolean; permission?: string }): NotifySupport {
  if (!env.secure) return "insecure";
  if (!env.hasApi) return "unsupported";
  if (env.permission === "granted") return "ok";
  if (env.permission === "denied") return "denied";
  return "default";
}
