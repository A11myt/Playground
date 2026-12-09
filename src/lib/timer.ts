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
/** How many countdowns can exist at the same time. */
export const MAX_TIMERS = 8;
/** Longest name of a countdown ("Nudeln", "Tee"). */
export const MAX_LABEL_LENGTH = 30;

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

export type TimerMode = "countdown" | "interval" | "stopwatch";

/** One of several countdowns, each with its own optional name. */
export interface NamedCountdown {
  /** Positive integer, unique within the state. */
  id: number;
  /** Optional name; empty shows as "Timer 2" etc. */
  label: string;
  countdown: Countdown;
}

export interface TimerState {
  mode: TimerMode;
  /** At least one countdown, in the order they were added. */
  timers: NamedCountdown[];
  /** The countdown shown big (and controlled by the keyboard). */
  activeId: number;
  stopwatch: Stopwatch;
}

const DEFAULT_COUNTDOWN: Countdown = { duration: 5 * MINUTE, remaining: 5 * MINUTE, endAt: null };

export const initialTimerState: TimerState = {
  mode: "countdown",
  timers: [{ id: 1, label: "", countdown: DEFAULT_COUNTDOWN }],
  activeId: 1,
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

// --- Several countdowns -------------------------------------------------------

/** The countdown shown big; falls back to the first one. */
export function activeTimer(state: TimerState): NamedCountdown {
  return state.timers.find((t) => t.id === state.activeId) ?? state.timers[0];
}

/** Name to show: the own name, or "Timer 2" by position. */
export function timerName(state: TimerState, id: number): string {
  const index = state.timers.findIndex((t) => t.id === id);
  const timer = state.timers[index];
  if (!timer) return "Timer";
  return timer.label.trim() || `Timer ${index + 1}`;
}

/** Applies `fn` to the countdown with the given id. */
export function updateTimer(state: TimerState, id: number, fn: (c: Countdown) => Countdown): TimerState {
  return { ...state, timers: state.timers.map((t) => (t.id === id ? { ...t, countdown: fn(t.countdown) } : t)) };
}

export function renameTimer(state: TimerState, id: number, label: string): TimerState {
  const clean = label.replace(/\s+/g, " ").trimStart().slice(0, MAX_LABEL_LENGTH);
  return { ...state, timers: state.timers.map((t) => (t.id === id ? { ...t, label: clean } : t)) };
}

export const canAddTimer = (state: TimerState) => state.timers.length < MAX_TIMERS;

/**
 * Adds a stopped countdown at the end and makes it the active one.
 * Does nothing once MAX_TIMERS exist.
 */
export function addTimer(state: TimerState, duration: number, label = ""): TimerState {
  if (!canAddTimer(state)) return state;
  const id = Math.max(0, ...state.timers.map((t) => t.id)) + 1;
  const timer: NamedCountdown = { id, label: label.slice(0, MAX_LABEL_LENGTH), countdown: setCountdown(duration) };
  return { ...state, timers: [...state.timers, timer], activeId: id };
}

/**
 * Removes a countdown (the last one can't be removed). If it was the active
 * one, its neighbour becomes active.
 */
export function removeTimer(state: TimerState, id: number): TimerState {
  const index = state.timers.findIndex((t) => t.id === id);
  if (index < 0 || state.timers.length <= 1) return state;
  const timers = state.timers.filter((t) => t.id !== id);
  const activeId = state.activeId === id ? timers[Math.min(index, timers.length - 1)].id : state.activeId;
  return { ...state, timers, activeId };
}

/**
 * Starts a countdown from outside the tool (command palette). Reuses the
 * shown countdown when it is idle and untouched (full or finished), else
 * adds a new one; with MAX_TIMERS taken it reuses any idle, untouched one.
 * A paused countdown with time left is never overwritten. The started one
 * becomes the active countdown. Returns null when nothing is free.
 */
export function startCountdownFromOutside(state: TimerState, duration: number, label: string, now: number): TimerState | null {
  const s = settleFinished(state, now);
  const free = (t: NamedCountdown) =>
    !isCountdownRunning(t.countdown) && (t.countdown.remaining === t.countdown.duration || t.countdown.remaining === 0);
  let next = s;
  let id: number;
  const active = activeTimer(s);
  if (free(active)) id = active.id;
  else if (canAddTimer(s)) {
    next = addTimer(s, duration, label);
    id = next.activeId;
  } else {
    const other = s.timers.find(free);
    if (!other) return null;
    id = other.id;
  }
  next = updateTimer(next, id, () => startCountdown(setCountdown(duration), now));
  next = renameTimer(next, id, label);
  return { ...next, mode: "countdown", activeId: id };
}

/** Running countdowns, the one ending first first. */
export function runningTimers(state: TimerState, now: number): NamedCountdown[] {
  return state.timers
    .filter((t) => isCountdownRunning(t.countdown))
    .sort((a, b) => countdownRemaining(a.countdown, now) - countdownRemaining(b.countdown, now));
}

/** Ids of running countdowns that reached zero at `now`. */
export function finishedTimerIds(state: TimerState, now: number): number[] {
  return state.timers
    .filter((t) => isCountdownRunning(t.countdown) && countdownRemaining(t.countdown, now) === 0)
    .map((t) => t.id);
}

/** Stops every running countdown that reached zero (keeps it at 0:00). */
export function settleFinished(state: TimerState, now: number): TimerState {
  const ids = finishedTimerIds(state, now);
  if (!ids.length) return state;
  return {
    ...state,
    timers: state.timers.map((t) => (ids.includes(t.id) ? { ...t, countdown: pauseCountdown(t.countdown, now) } : t)),
  };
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

function parseTimers(v: unknown): NamedCountdown[] | null {
  if (!Array.isArray(v)) return null;
  const seen = new Set<number>();
  const timers: NamedCountdown[] = [];
  for (const item of v) {
    if (typeof item !== "object" || item === null) continue;
    const { id, label, countdown } = item as Record<string, unknown>;
    const parsed = parseCountdown(countdown);
    if (!parsed || typeof id !== "number" || !Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    timers.push({ id, label: typeof label === "string" ? label.slice(0, MAX_LABEL_LENGTH) : "", countdown: parsed });
    if (timers.length >= MAX_TIMERS) break;
  }
  return timers.length ? timers : null;
}

/**
 * Parses stored JSON; broken parts fall back to their initial value.
 * Older versions stored a single `countdown`, it becomes the only timer.
 */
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
  const legacy = parseCountdown(v.countdown);
  const timers = parseTimers(v.timers) ?? (legacy ? [{ id: 1, label: "", countdown: legacy }] : initialTimerState.timers);
  const activeId = timers.some((t) => t.id === v.activeId) ? (v.activeId as number) : timers[0].id;
  return {
    mode: v.mode === "stopwatch" || v.mode === "interval" ? v.mode : "countdown",
    timers,
    activeId,
    stopwatch: parseStopwatch(v.stopwatch) ?? initialTimerState.stopwatch,
  };
}

// --- Tab title and keyboard ---------------------------------------------------

/**
 * Short status for the browser tab title, so a running clock can be seen
 * from another tab:
 * - "⏰ Zeit abgelaufen!" (or "⏰ Nudeln abgelaufen!", "⏰ 2 Timer
 *   abgelaufen!") for countdowns whose alarm rang (`rang` = their ids),
 * - "⏳ 4:05" for the running countdown that ends first, with its name if it
 *   has one and "(+2)" for further running ones,
 * - "⏱ 1:23" while only the stopwatch runs.
 * Null when nothing runs.
 */
export function timerTitle(state: TimerState, now: number, rang: readonly number[]): string | null {
  const rung = state.timers.filter(
    (t) => rang.includes(t.id) && !isCountdownRunning(t.countdown) && isCountdownDone(t.countdown, now),
  );
  if (rung.length > 1) return `⏰ ${rung.length} Timer abgelaufen!`;
  if (rung.length === 1) return rung[0].label.trim() ? `⏰ ${rung[0].label.trim()} abgelaufen!` : "⏰ Zeit abgelaufen!";
  const running = runningTimers(state, now);
  if (running.length) {
    const [first] = running;
    const name = first.label.trim() ? ` ${first.label.trim()}` : "";
    const more = running.length > 1 ? ` (+${running.length - 1})` : "";
    return `⏳ ${formatDuration(countdownRemaining(first.countdown, now), "up")}${name}${more}`;
  }
  const { stopwatch } = state;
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
  // interval: only Space and R
  return null;
}
