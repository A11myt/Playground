/**
 * Countdown and stopwatch logic without React. All functions take `now`
 * (ms timestamp) explicitly: the clocks store absolute timestamps while
 * running, so they stay correct when the tab sleeps, the phone locks or the
 * page reloads (state is kept in localStorage).
 */

export const TIMER_KEY = "timer.state";
/** Longest countdown that can be set (also the cap for "+1 min"). */
export const MAX_COUNTDOWN_MS = 24 * 60 * 60 * 1000;
export const COUNTDOWN_PRESETS_MIN = [1, 3, 5, 10, 15, 25] as const;
export const MAX_LAPS = 99;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

export interface Countdown {
  /** The duration that was set; "reset" returns to it. */
  duration: number;
  /** Time left while paused (ignored while running). */
  remaining: number;
  /** End timestamp while running, null while paused/stopped. */
  endAt: number | null;
}

export interface Stopwatch {
  /** Time measured before the current run (ignored part while running). */
  elapsed: number;
  /** Start timestamp of the current run, null while stopped. */
  startAt: number | null;
  /** Total elapsed time at each lap press, oldest first. */
  laps: number[];
}

export type TimerMode = "countdown" | "stopwatch";

export interface TimerState {
  mode: TimerMode;
  countdown: Countdown;
  stopwatch: Stopwatch;
}

export const initialTimerState: TimerState = {
  mode: "countdown",
  countdown: { duration: 5 * MINUTE, remaining: 5 * MINUTE, endAt: null },
  stopwatch: { elapsed: 0, startAt: null, laps: [] },
};

/**
 * Parses a duration typed by the user:
 * - plain number = minutes ("5", "1,5" or "1.5" = 90 s)
 * - "m:ss" ("2:30") or "h:mm:ss" ("1:00:00")
 * Returns ms, or null for empty, malformed, zero or too long input.
 */
export function parseDuration(input: string): number | null {
  const text = input.trim().replace(",", ".");
  if (!text) return null;

  let ms: number;
  if (/^\d+(\.\d+)?$/.test(text)) {
    ms = Math.round(Number(text) * MINUTE);
  } else if (/^\d+(:\d{1,2}){1,2}$/.test(text)) {
    const parts = text.split(":").map(Number);
    if (parts.slice(1).some((p) => p > 59)) return null;
    const [h, m, s] = parts.length === 3 ? parts : [0, ...parts];
    ms = h * HOUR + m * MINUTE + s * SECOND;
  } else {
    return null;
  }
  return ms > 0 && ms <= MAX_COUNTDOWN_MS ? ms : null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * "4:05", "12:00" or "1:02:03". Countdowns round up (so "0:00" only shows at
 * the very end), the stopwatch rounds down.
 */
export function formatDuration(ms: number, round: "up" | "down" = "down"): string {
  const totalSeconds = Math.max(0, round === "up" ? Math.ceil(ms / SECOND) : Math.floor(ms / SECOND));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Stopwatch display with hundredths: "1:23.45" or "1:02:03.45". */
export function formatStopwatch(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const hundredths = Math.floor((safe % SECOND) / 10);
  return `${formatDuration(safe)}.${pad(hundredths)}`;
}

// --- Countdown ---------------------------------------------------------------

export function countdownRemaining(c: Countdown, now: number): number {
  return c.endAt === null ? c.remaining : Math.max(0, c.endAt - now);
}

export const isCountdownRunning = (c: Countdown) => c.endAt !== null;

/** A countdown that ran out (running or not). */
export const isCountdownDone = (c: Countdown, now: number) => countdownRemaining(c, now) === 0;

export function setCountdown(duration: number): Countdown {
  const d = Math.min(Math.max(0, duration), MAX_COUNTDOWN_MS);
  return { duration: d, remaining: d, endAt: null };
}

export function startCountdown(c: Countdown, now: number): Countdown {
  if (c.endAt !== null) return c;
  // Starting a finished countdown starts it over.
  const remaining = c.remaining > 0 ? c.remaining : c.duration;
  if (remaining <= 0) return c;
  return { ...c, remaining, endAt: now + remaining };
}

export function pauseCountdown(c: Countdown, now: number): Countdown {
  if (c.endAt === null) return c;
  return { ...c, remaining: countdownRemaining(c, now), endAt: null };
}

export const resetCountdown = (c: Countdown): Countdown => ({ ...c, remaining: c.duration, endAt: null });

/** Adds time (e.g. "+1 min"), running or paused, capped at MAX_COUNTDOWN_MS. */
export function addToCountdown(c: Countdown, ms: number, now: number): Countdown {
  const remaining = Math.min(countdownRemaining(c, now) + ms, MAX_COUNTDOWN_MS);
  return c.endAt === null ? { ...c, remaining } : { ...c, remaining, endAt: now + remaining };
}

// --- Stopwatch ---------------------------------------------------------------

export function stopwatchElapsed(s: Stopwatch, now: number): number {
  return s.startAt === null ? s.elapsed : s.elapsed + Math.max(0, now - s.startAt);
}

export const isStopwatchRunning = (s: Stopwatch) => s.startAt !== null;

export function startStopwatch(s: Stopwatch, now: number): Stopwatch {
  return s.startAt === null ? { ...s, startAt: now } : s;
}

export function stopStopwatch(s: Stopwatch, now: number): Stopwatch {
  return s.startAt === null ? s : { ...s, elapsed: stopwatchElapsed(s, now), startAt: null };
}

export const resetStopwatch = (): Stopwatch => ({ elapsed: 0, startAt: null, laps: [] });

/** Records a lap at the current total time (only while running). */
export function lapStopwatch(s: Stopwatch, now: number): Stopwatch {
  if (s.startAt === null || s.laps.length >= MAX_LAPS) return s;
  return { ...s, laps: [...s.laps, stopwatchElapsed(s, now)] };
}

/** Duration of each lap (difference to the previous lap), oldest first. */
export function lapSplits(laps: readonly number[]): number[] {
  return laps.map((total, i) => total - (i > 0 ? laps[i - 1] : 0));
}

// --- Storage -----------------------------------------------------------------

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isTimeOrNull = (v: unknown): v is number | null => v === null || isTime(v);

function parseCountdown(v: unknown): Countdown | null {
  if (typeof v !== "object" || v === null) return null;
  const { duration, remaining, endAt } = v as Record<string, unknown>;
  if (!isTime(duration) || !isTime(remaining) || !isTimeOrNull(endAt)) return null;
  if (duration > MAX_COUNTDOWN_MS || remaining > MAX_COUNTDOWN_MS) return null;
  return { duration, remaining, endAt };
}

function parseStopwatch(v: unknown): Stopwatch | null {
  if (typeof v !== "object" || v === null) return null;
  const { elapsed, startAt, laps } = v as Record<string, unknown>;
  if (!isTime(elapsed) || !isTimeOrNull(startAt) || !Array.isArray(laps)) return null;
  return { elapsed, startAt, laps: laps.filter(isTime).slice(0, MAX_LAPS) };
}

/** Parses stored JSON; broken parts fall back to their initial value. */
export function parseTimerState(raw: string | null): TimerState {
  if (raw === null) return initialTimerState;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return initialTimerState;
  }
  if (typeof data !== "object" || data === null) return initialTimerState;
  const v = data as Record<string, unknown>;
  return {
    mode: v.mode === "stopwatch" ? "stopwatch" : "countdown",
    countdown: parseCountdown(v.countdown) ?? initialTimerState.countdown,
    stopwatch: parseStopwatch(v.stopwatch) ?? initialTimerState.stopwatch,
  };
}

// --- Tab title and keyboard ---------------------------------------------------

/**
 * Short status for the browser tab title, so a running clock can be seen
 * from another tab: "⏰ Zeit abgelaufen!" after the alarm rang, "⏳ 4:05"
 * while the countdown runs, "⏱ 1:23" while the stopwatch runs (the
 * countdown wins if both run). Null when nothing runs.
 */
export function timerTitle(state: TimerState, now: number, rang: boolean): string | null {
  const { countdown, stopwatch } = state;
  if (rang && !isCountdownRunning(countdown) && isCountdownDone(countdown, now)) return "⏰ Zeit abgelaufen!";
  if (isCountdownRunning(countdown)) return `⏳ ${formatDuration(countdownRemaining(countdown, now), "up")}`;
  if (isStopwatchRunning(stopwatch)) return `⏱ ${formatDuration(stopwatchElapsed(stopwatch, now))}`;
  return null;
}

export type TimerKeyAction = "toggle" | "reset" | "lap" | "addMinute";

/**
 * Keyboard shortcuts while the Timer is shown: Space = start/pause,
 * R = reset, L = lap (stopwatch), + = one more minute (countdown).
 * Keys that don't apply to the current mode return null.
 */
export function timerKeyAction(key: string, mode: TimerMode): TimerKeyAction | null {
  if (key === " " || key === "Spacebar") return "toggle";
  if (key === "r" || key === "R") return "reset";
  if (mode === "stopwatch" && (key === "l" || key === "L")) return "lap";
  if (mode === "countdown" && key === "+") return "addMinute";
  return null;
}
