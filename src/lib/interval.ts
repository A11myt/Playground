/**
 * Interval timer (Pomodoro, Tabata, training): rounds of work and rest.
 * Like the stopwatch it only stores the elapsed time and a start timestamp,
 * the current phase is computed from that, so it stays right when the tab
 * sleeps or the page reloads.
 *
 * Sequence for 3 rounds: work, rest, work, rest, work (no rest at the end).
 */
import { MAX_COUNTDOWN_MS, formatDuration } from "./timer";

export const INTERVAL_KEY = "timer.interval";
export const MAX_ROUNDS = 99;

export interface IntervalPlan {
  /** Work phase in ms (> 0). */
  work: number;
  /** Rest phase in ms (0 = no rest). */
  rest: number;
  /** Number of work phases, 1 … MAX_ROUNDS. */
  rounds: number;
}

export interface IntervalState {
  plan: IntervalPlan;
  /** Time run before the current start (all of it while paused). */
  elapsed: number;
  /** Start timestamp while running, null while paused/stopped. */
  startAt: number | null;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;

export const INTERVAL_PRESETS: readonly { name: string; plan: IntervalPlan }[] = [
  { name: "Pomodoro", plan: { work: 25 * MINUTE, rest: 5 * MINUTE, rounds: 4 } },
  { name: "Tabata", plan: { work: 20 * SECOND, rest: 10 * SECOND, rounds: 8 } },
  { name: "40/20", plan: { work: 40 * SECOND, rest: 20 * SECOND, rounds: 8 } },
];

export const initialIntervalState: IntervalState = { plan: INTERVAL_PRESETS[0].plan, elapsed: 0, startAt: null };

export type IntervalPhaseKind = "work" | "rest" | "done";

export interface IntervalPhase {
  kind: IntervalPhaseKind;
  /** 1-based round (the last round once done). */
  round: number;
  /** Time left in this phase (0 once done). */
  remaining: number;
  /** Position in the sequence (0 = first work), changes on every switch. */
  index: number;
}

export function intervalTotal(plan: IntervalPlan): number {
  return plan.rounds * plan.work + (plan.rounds - 1) * plan.rest;
}

export function intervalElapsed(s: IntervalState, now: number): number {
  const run = s.startAt === null ? s.elapsed : s.elapsed + Math.max(0, now - s.startAt);
  return Math.min(run, intervalTotal(s.plan));
}

/** Which phase is on after `elapsed` ms. */
export function intervalPhase(plan: IntervalPlan, elapsed: number): IntervalPhase {
  const total = intervalTotal(plan);
  if (elapsed >= total) return { kind: "done", round: plan.rounds, remaining: 0, index: plan.rounds * 2 - 1 };
  const cycle = plan.work + plan.rest;
  const round = Math.floor(elapsed / cycle);
  const inCycle = elapsed - round * cycle;
  if (inCycle < plan.work) return { kind: "work", round: round + 1, remaining: plan.work - inCycle, index: round * 2 };
  return { kind: "rest", round: round + 1, remaining: cycle - inCycle, index: round * 2 + 1 };
}

export const isIntervalRunning = (s: IntervalState) => s.startAt !== null;

export function startInterval(s: IntervalState, now: number): IntervalState {
  if (s.startAt !== null) return s;
  // Starting a finished run starts it over.
  const elapsed = s.elapsed >= intervalTotal(s.plan) ? 0 : s.elapsed;
  return { ...s, elapsed, startAt: now };
}

export function pauseInterval(s: IntervalState, now: number): IntervalState {
  return s.startAt === null ? s : { ...s, elapsed: intervalElapsed(s, now), startAt: null };
}

export const resetInterval = (s: IntervalState): IntervalState => ({ ...s, elapsed: 0, startAt: null });

/** True once a running interval reached its end (to stop it and ring). */
export function isIntervalFinished(s: IntervalState, now: number): boolean {
  return s.startAt !== null && intervalElapsed(s, now) >= intervalTotal(s.plan);
}

/** A new plan always starts from the beginning, stopped. */
export function setIntervalPlan(plan: IntervalPlan): IntervalState {
  return { plan, elapsed: 0, startAt: null };
}

export function isValidPlan(plan: IntervalPlan): boolean {
  return (
    Number.isFinite(plan.work) && plan.work > 0 && plan.work <= MAX_COUNTDOWN_MS &&
    Number.isFinite(plan.rest) && plan.rest >= 0 && plan.rest <= MAX_COUNTDOWN_MS &&
    Number.isInteger(plan.rounds) && plan.rounds >= 1 && plan.rounds <= MAX_ROUNDS
  );
}

export const samePlan = (a: IntervalPlan, b: IntervalPlan) => a.work === b.work && a.rest === b.rest && a.rounds === b.rounds;

/** "0:40 / 0:20 × 8" */
export function planText(plan: IntervalPlan): string {
  return `${formatDuration(plan.work)} / ${formatDuration(plan.rest)} × ${plan.rounds}`;
}

export const phaseLabel = (kind: IntervalPhaseKind) => (kind === "work" ? "Arbeit" : kind === "rest" ? "Pause" : "Fertig");

/** Tab title while running: "🔁 Arbeit 3/8 0:12". */
export function intervalTitle(s: IntervalState, now: number): string | null {
  if (!isIntervalRunning(s)) return null;
  const p = intervalPhase(s.plan, intervalElapsed(s, now));
  if (p.kind === "done") return null;
  return `🔁 ${phaseLabel(p.kind)} ${p.round}/${s.plan.rounds} ${formatDuration(p.remaining, "up")}`;
}

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

export function parseIntervalState(raw: string | null): IntervalState {
  if (raw === null) return initialIntervalState;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return initialIntervalState;
  }
  if (typeof data !== "object" || data === null) return initialIntervalState;
  const { plan, elapsed, startAt } = data as Record<string, unknown>;
  if (typeof plan !== "object" || plan === null) return initialIntervalState;
  const { work, rest, rounds } = plan as Record<string, unknown>;
  const parsed = { work, rest, rounds } as IntervalPlan;
  if (!isValidPlan(parsed)) return initialIntervalState;
  return {
    plan: parsed,
    elapsed: isTime(elapsed) ? Math.min(elapsed, intervalTotal(parsed)) : 0,
    startAt: isTime(startAt) ? startAt : null,
  };
}
