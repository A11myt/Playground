import React, { useCallback, useEffect, useRef, useState } from "react";
import { useStorageChange } from "@/components/utils/useStorageChange";
import {
  COUNTDOWN_PRESETS_MIN,
  TIMER_KEY,
  addToCountdown,
  countdownRemaining,
  formatDuration,
  formatStopwatch,
  initialTimerState,
  isCountdownRunning,
  isStopwatchRunning,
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
  type TimerMode,
  type TimerState,
} from "@/lib/timer";

const MINUTE = 60_000;

const buttonBase =
  "min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";
const primaryButton = `${buttonBase} bg-futureOrange-500 text-white hover:bg-futureOrange-600`;
const secondaryButton = `${buttonBase} border border-light-200 bg-white text-light-700 hover:border-futureOrange-500 dark:border-night-100 dark:bg-night-300 dark:text-snow-100`;

/**
 * Short beeps via Web Audio (no sound file). The context is created on the
 * Start click, because browsers (iOS in particular) only allow audio that a
 * user gesture unlocked.
 */
function useAlarm() {
  const ctx = useRef<AudioContext | null>(null);

  const unlock = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      ctx.current ??= new AudioCtx();
      void ctx.current.resume();
    } catch {
      // no audio available: the visual alarm still shows
    }
  }, []);

  const ring = useCallback(() => {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    const audio = ctx.current;
    if (!audio) return;
    for (let i = 0; i < 3; i++) {
      const start = audio.currentTime + i * 0.45;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.32);
    }
  }, []);

  return { unlock, ring };
}

export default function Timer() {
  const [state, setState] = useState<TimerState>(initialTimerState);
  const [now, setNow] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState(false);
  const [rang, setRang] = useState(false);
  const { unlock, ring } = useAlarm();
  const rootRef = useRef<HTMLDivElement>(null);

  // Stored state is read after mount (the page is pre-rendered). A countdown
  // that ran out while the page was closed shows as done, without a beep.
  const loadStored = () => {
    let stored = initialTimerState;
    try {
      stored = parseTimerState(localStorage.getItem(TIMER_KEY));
    } catch {
      // storage blocked
    }
    const t = Date.now();
    if (isCountdownRunning(stored.countdown) && countdownRemaining(stored.countdown, t) === 0) {
      stored = { ...stored, countdown: pauseCountdown(stored.countdown, t) };
    }
    setState(stored);
    setNow(t);
  };
  useEffect(() => {
    loadStored();
    setLoaded(true);
  }, []);
  // Restored from a backup, reset, or started/paused in another tab.
  useStorageChange([TIMER_KEY], loadStored);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(TIMER_KEY, JSON.stringify(state));
    } catch {
      // quota or blocked storage: the timer just isn't kept
    }
  }, [state, loaded]);

  // Tick only while a clock runs. Both clocks keep running when another tool
  // is shown (all tools stay mounted), so the alarm also rings from there.
  const running = isCountdownRunning(state.countdown) || isStopwatchRunning(state.stopwatch);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 50);
    return () => clearInterval(id);
  }, [running]);

  // Countdown reached zero: stop it there and ring once.
  useEffect(() => {
    if (!isCountdownRunning(state.countdown) || countdownRemaining(state.countdown, now) > 0) return;
    setState((s) => ({ ...s, countdown: pauseCountdown(s.countdown, now) }));
    setRang(true);
    ring();
  }, [now, state.countdown, ring]);

  const update = (fn: (s: TimerState, t: number) => TimerState) => {
    const t = Date.now();
    setNow(t);
    setState((s) => fn(s, t));
  };

  const setMode = (mode: TimerMode) => update((s) => ({ ...s, mode }));

  // --- Countdown ---
  const { countdown, stopwatch } = state;
  const remaining = countdownRemaining(countdown, now);
  const countdownRunning = isCountdownRunning(countdown);
  const done = loaded && remaining === 0;

  const applyDuration = (ms: number) => {
    setRang(false);
    update((s) => ({ ...s, countdown: setCountdown(ms) }));
  };

  const submitInput = (e: React.FormEvent) => {
    e.preventDefault();
    const ms = parseDuration(input);
    setInputError(ms === null);
    if (ms === null) return;
    applyDuration(ms);
    setInput("");
  };

  const toggleCountdown = () => {
    if (countdownRunning) {
      update((s) => ({ ...s, countdown: pauseCountdown(s.countdown, Date.now()) }));
    } else {
      unlock();
      setRang(false);
      update((s, t) => ({ ...s, countdown: startCountdown(s.countdown, t) }));
    }
  };

  const addMinute = () => update((s, t) => ({ ...s, countdown: addToCountdown(s.countdown, MINUTE, t) }));

  const reset = () => {
    setRang(false);
    update((s) => ({ ...s, countdown: resetCountdown(s.countdown) }));
  };

  // --- Stopwatch ---
  const elapsed = stopwatchElapsed(stopwatch, now);
  const stopwatchRunning = isStopwatchRunning(stopwatch);
  const splits = lapSplits(stopwatch.laps);

  const toggleStopwatch = () =>
    update((s, t) => ({ ...s, stopwatch: isStopwatchRunning(s.stopwatch) ? stopStopwatch(s.stopwatch, t) : startStopwatch(s.stopwatch, t) }));
  const lap = () => update((s, t) => ({ ...s, stopwatch: lapStopwatch(s.stopwatch, t) }));
  const resetWatch = () => update((s) => ({ ...s, stopwatch: resetStopwatch() }));

  // Remaining/elapsed time in the tab title, so it shows from other tabs.
  // The original title comes back once nothing runs (or on unmount).
  const title = loaded ? timerTitle(state, now, rang) : null;
  const baseTitle = useRef<string | null>(null);
  useEffect(() => {
    baseTitle.current ??= document.title;
    document.title = title ? `${title} · ${baseTitle.current}` : baseTitle.current;
  }, [title]);
  useEffect(() => () => {
    if (baseTitle.current !== null) document.title = baseTitle.current;
  }, []);

  // Keyboard shortcuts, only while the Timer is the visible page (all tools
  // stay mounted) and not while typing or with a focused button/link (Space
  // would press it a second time).
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (!rootRef.current?.closest('[aria-hidden="false"]')) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(target.tagName))) return;
    const action = timerKeyAction(e.key, state.mode);
    if (!action) return;
    e.preventDefault();
    if (state.mode === "countdown") {
      if (action === "toggle") toggleCountdown();
      else if (action === "reset") reset();
      else if (action === "addMinute") addMinute();
    } else {
      if (action === "toggle") toggleStopwatch();
      else if (action === "lap") lap();
      else if (action === "reset" && !stopwatchRunning) resetWatch();
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tab = (mode: TimerMode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={state.mode === mode}
      onClick={() => setMode(mode)}
      className={`min-h-[40px] flex-1 rounded-md px-3 text-sm font-semibold transition-colors ${state.mode === mode
        ? "bg-white text-futureOrange-600 shadow dark:bg-night-300 dark:text-futureOrange-500"
        : "text-light-600 hover:text-futureOrange-500 dark:text-snow-200"
        }`}
    >
      {label}
    </button>
  );

  return (
    <div ref={rootRef} className="flex h-full w-full flex-col items-center gap-4 overflow-y-auto">
      <div role="tablist" aria-label="Timer-Modus" className="flex w-full max-w-sm gap-1 rounded-lg bg-light-100 p-1 dark:bg-night-200">
        {tab("countdown", "Countdown")}
        {tab("stopwatch", "Stoppuhr")}
      </div>

      {state.mode === "countdown" ? (
        <section aria-label="Countdown" className="flex w-full max-w-sm flex-col items-center gap-4">
          <output
            aria-label="Verbleibende Zeit"
            className={`block font-mono text-6xl font-bold leading-none tabular-nums ${done ? "animate-pulse text-futureOrange-600 dark:text-futureOrange-500" : "text-light-900 dark:text-snow-50"}`}
          >
            {formatDuration(remaining, "up")}
          </output>
          <p aria-live="assertive" className="-mt-2 h-5 text-sm font-semibold text-futureOrange-600 dark:text-futureOrange-500">
            {done && (rang ? "Zeit abgelaufen!" : "Abgelaufen")}
          </p>

          <div className="flex w-full gap-2">
            <button type="button" onClick={toggleCountdown} className={`${primaryButton} flex-1`}>
              {countdownRunning ? "Pause" : done ? "Neu starten" : "Start"}
            </button>
            <button
              type="button"
              onClick={addMinute}
              className={secondaryButton}
            >
              +1 min
            </button>
            <button
              type="button"
              onClick={reset}
              className={secondaryButton}
            >
              Zurücksetzen
            </button>
          </div>

          <div className="grid w-full grid-cols-3 gap-2" role="group" aria-label="Schnellwahl">
            {COUNTDOWN_PRESETS_MIN.map((min) => (
              <button
                key={min}
                type="button"
                onClick={() => applyDuration(min * MINUTE)}
                aria-pressed={!countdownRunning && countdown.duration === min * MINUTE}
                className={`min-h-[40px] rounded-full border px-3 text-sm font-semibold transition-colors ${countdown.duration === min * MINUTE
                  ? "border-futureOrange-500 text-futureOrange-600 dark:text-futureOrange-500"
                  : "border-light-200 text-light-600 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-200"
                  }`}
              >
                {min} min
              </button>
            ))}
          </div>

          <form onSubmit={submitInput} className="flex w-full gap-2">
            <label className="flex-1">
              <span className="sr-only">Eigene Dauer (Minuten oder m:ss)</span>
              <input
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setInputError(false);
                }}
                inputMode="decimal"
                placeholder="Dauer, z. B. 7 oder 2:30"
                aria-invalid={inputError}
                className={`w-full rounded-md border bg-white px-3 py-2 text-sm touch:text-base text-light-900 focus:outline-none dark:bg-night-300 dark:text-snow-50 ${inputError ? "border-futureOrange-600" : "border-light-200 focus:border-futureOrange-500 dark:border-night-100"}`}
              />
            </label>
            <button type="submit" className={secondaryButton}>
              Setzen
            </button>
          </form>
          <p className="-mt-2 h-4 text-xs text-light-500 dark:text-snow-300">
            {inputError ? "Bitte Minuten (7, 1,5) oder m:ss / h:mm:ss eingeben, höchstens 24 h." : `Eingestellt: ${formatDuration(countdown.duration)}`}
          </p>
        </section>
      ) : (
        <section aria-label="Stoppuhr" className="flex w-full max-w-sm flex-col items-center gap-4">
          <output aria-label="Gemessene Zeit" className="block font-mono leading-none text-5xl font-bold tabular-nums text-light-900 dark:text-snow-50">
            {formatStopwatch(elapsed)}
          </output>
          <div className="flex w-full gap-2">
            <button
              type="button"
              onClick={toggleStopwatch}
              className={`${primaryButton} flex-1`}
            >
              {stopwatchRunning ? "Stopp" : elapsed > 0 ? "Weiter" : "Start"}
            </button>
            {stopwatchRunning ? (
              <button type="button" onClick={lap} className={`${secondaryButton} flex-1`}>
                Runde
              </button>
            ) : (
              <button
                type="button"
                disabled={elapsed === 0}
                onClick={resetWatch}
                className={`${secondaryButton} flex-1`}
              >
                Zurücksetzen
              </button>
            )}
          </div>
          {splits.length > 0 && (
            <ol aria-label="Runden" className="flex w-full flex-col divide-y divide-light-200 text-sm dark:divide-night-100">
              {splits
                .map((split, i) => ({ split, i, total: stopwatch.laps[i] }))
                .reverse()
                .map(({ split, i, total }) => (
                  <li key={i} className="flex justify-between py-1.5 font-mono tabular-nums text-light-700 dark:text-snow-100">
                    <span className="text-light-500 dark:text-snow-300">Runde {i + 1}</span>
                    <span>{formatStopwatch(split)}</span>
                    <span className="text-light-500 dark:text-snow-300">{formatStopwatch(total)}</span>
                  </li>
                ))}
            </ol>
          )}
        </section>
      )}
      <p className="text-xs text-light-500 touch:hidden dark:text-snow-300">
        Tastatur: <kbd>Leertaste</kbd> Start/Pause · <kbd>R</kbd> Zurücksetzen ·{" "}
        {state.mode === "countdown" ? <><kbd>+</kbd> 1 min</> : <><kbd>L</kbd> Runde</>}
      </p>
    </div>
  );
}
