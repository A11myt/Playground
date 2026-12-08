import React, { useState } from "react";
import { formatDuration, parseDuration } from "@/lib/timer";
import {
  INTERVAL_PRESETS,
  MAX_ROUNDS,
  intervalElapsed,
  intervalPhase,
  intervalTotal,
  isIntervalRunning,
  isValidPlan,
  phaseLabel,
  planText,
  samePlan,
  type IntervalPlan,
  type IntervalState,
} from "@/lib/interval";

interface Props {
  interval: IntervalState;
  now: number;
  loaded: boolean;
  onToggle: () => void;
  onReset: () => void;
  onPlan: (plan: IntervalPlan) => void;
  primaryButton: string;
  secondaryButton: string;
}

const inputClass =
  "w-full rounded-md border bg-white px-3 py-2 text-sm touch:text-base text-light-900 focus:outline-none dark:bg-night-300 dark:text-snow-50";

/** Rest may be "0" (no rest); everything else like the countdown input. */
const parseRest = (text: string) => (/^\s*0+([.,]0*)?\s*$/.test(text) ? 0 : parseDuration(text));

/** Interval mode of the Timer: phase display, controls and plan picker. */
export default function IntervalPanel({ interval, now, loaded, onToggle, onReset, onPlan, primaryButton, secondaryButton }: Props) {
  const [work, setWork] = useState("");
  const [rest, setRest] = useState("");
  const [rounds, setRounds] = useState("");
  const [error, setError] = useState(false);

  const { plan } = interval;
  const elapsed = intervalElapsed(interval, now);
  const phase = intervalPhase(plan, elapsed);
  const running = isIntervalRunning(interval);
  const total = intervalTotal(plan);
  const started = elapsed > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // Empty fields keep the current value.
    const next: IntervalPlan = {
      work: work.trim() ? parseDuration(work) ?? -1 : plan.work,
      rest: rest.trim() ? parseRest(rest) ?? -1 : plan.rest,
      rounds: rounds.trim() ? Number(rounds.trim()) : plan.rounds,
    };
    if (!isValidPlan(next)) {
      setError(true);
      return;
    }
    setError(false);
    setWork("");
    setRest("");
    setRounds("");
    onPlan(next);
  };

  const phaseColor =
    phase.kind === "rest"
      ? "text-frost-300 dark:text-frost-100"
      : phase.kind === "done"
        ? "text-futureOrange-600 dark:text-futureOrange-500"
        : "text-light-900 dark:text-snow-50";

  return (
    <section aria-label="Intervall" className="flex w-full max-w-sm flex-col items-center gap-4">
      <p aria-live="polite" className={`h-6 text-lg font-semibold ${phaseColor}`} data-phase={phase.kind}>
        {loaded && (phase.kind === "done" ? "Fertig!" : `${phaseLabel(phase.kind)} · Runde ${phase.round}/${plan.rounds}`)}
      </p>
      <output
        aria-label="Phase verbleibend"
        className={`-mt-2 block font-mono text-6xl font-bold leading-none tabular-nums ${phaseColor} ${phase.kind === "done" ? "animate-pulse" : ""}`}
      >
        {formatDuration(phase.remaining, "up")}
      </output>
      <div
        role="progressbar"
        aria-label="Gesamtfortschritt"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((elapsed / total) * 100)}
        className="h-2 w-full overflow-hidden rounded-full bg-light-200 dark:bg-night-100"
      >
        <div className="h-full bg-futureOrange-500" style={{ width: `${(elapsed / total) * 100}%` }} />
      </div>
      <p className="-mt-2 text-xs text-light-500 dark:text-snow-300">
        Noch {formatDuration(total - elapsed, "up")} von {formatDuration(total)}
      </p>

      <div className="flex w-full gap-2">
        <button type="button" onClick={onToggle} className={`${primaryButton} flex-1`}>
          {running ? "Pause" : phase.kind === "done" ? "Neu starten" : started ? "Weiter" : "Start"}
        </button>
        <button type="button" onClick={onReset} disabled={!started} className={`${secondaryButton} flex-1`}>
          Zurücksetzen
        </button>
      </div>

      <div className="grid w-full grid-cols-3 gap-2" role="group" aria-label="Intervall-Vorlagen">
        {INTERVAL_PRESETS.map(({ name, plan: p }) => {
          const active = samePlan(p, plan);
          return (
            <button
              key={name}
              type="button"
              onClick={() => onPlan(p)}
              aria-pressed={active}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 text-sm font-semibold transition-colors ${active
                ? "border-futureOrange-500 text-futureOrange-600 dark:text-futureOrange-500"
                : "border-light-200 text-light-600 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-200"
                }`}
            >
              {name}
              <span className="text-[11px] font-normal text-light-500 dark:text-snow-300">{planText(p)}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="grid w-full grid-cols-[1fr_1fr_4.5rem_auto] items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-light-500 dark:text-snow-300">
          Arbeit
          <input
            value={work}
            onChange={(e) => (setWork(e.target.value), setError(false))}
            inputMode="decimal"
            placeholder={formatDuration(plan.work)}
            aria-invalid={error}
            className={`${inputClass} ${error ? "border-futureOrange-600" : "border-light-200 focus:border-futureOrange-500 dark:border-night-100"}`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-light-500 dark:text-snow-300">
          Pause
          <input
            value={rest}
            onChange={(e) => (setRest(e.target.value), setError(false))}
            inputMode="decimal"
            placeholder={formatDuration(plan.rest)}
            aria-invalid={error}
            className={`${inputClass} ${error ? "border-futureOrange-600" : "border-light-200 focus:border-futureOrange-500 dark:border-night-100"}`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-light-500 dark:text-snow-300">
          Runden
          <input
            value={rounds}
            onChange={(e) => (setRounds(e.target.value), setError(false))}
            inputMode="numeric"
            placeholder={String(plan.rounds)}
            aria-invalid={error}
            className={`${inputClass} ${error ? "border-futureOrange-600" : "border-light-200 focus:border-futureOrange-500 dark:border-night-100"}`}
          />
        </label>
        <button type="submit" className={secondaryButton}>
          Setzen
        </button>
      </form>
      <p className="-mt-2 h-4 text-center text-xs text-light-500 dark:text-snow-300">
        {error
          ? `Zeiten wie beim Countdown (0:40, 5), Pause auch 0, Runden 1–${MAX_ROUNDS}.`
          : "Leere Felder bleiben, ein neuer Plan startet von vorn."}
      </p>
    </section>
  );
}
