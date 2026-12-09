import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ALARM_REPEAT_CHOICES,
  TIMER_SETTINGS_KEY,
  alarmStep,
  alarmText,
  defaultTimerSettings,
  parseTimerSettings,
  repeatText,
  startAlarm,
  type Alarm,
  type NotifySupport,
  type TimerSettings,
} from "@/lib/alarm";
import {
  canKeepAwake,
  closeAlarmNotifications,
  currentNotifySupport,
  enableNotifications,
  showAlarmNotification,
} from "@/components/utils/timerNotify";
import { useStorageChange } from "@/components/utils/useStorageChange";
import { TIMER_COMMAND_EVENT, type TimerCommandDetail } from "@/components/utils/timerBridge";
import {
  COUNTDOWN_PRESETS_MIN,
  MAX_LABEL_LENGTH,
  MAX_TIMERS,
  TIMER_KEY,
  activeTimer,
  addTimer,
  addToCountdown,
  canAddTimer,
  countdownRemaining,
  formatDuration,
  finishedTimerIds,
  formatStopwatch,
  initialTimerState,
  isCountdownRunning,
  isStopwatchRunning,
  lapSplits,
  lapStopwatch,
  parseDuration,
  parseTimerState,
  pauseCountdown,
  removeTimer,
  renameTimer,
  resetCountdown,
  resetStopwatch,
  setCountdown,
  settleFinished,
  startCountdownFromOutside,
  startCountdown,
  startStopwatch,
  stopStopwatch,
  stopwatchElapsed,
  timerKeyAction,
  timerName,
  timerTitle,
  updateTimer,
  type Countdown,
  type TimerMode,
  type TimerState,
} from "@/lib/timer";
import {
  INTERVAL_KEY,
  initialIntervalState,
  intervalElapsed,
  intervalPhase,
  intervalTitle,
  isIntervalFinished,
  isIntervalRunning,
  parseIntervalState,
  pauseInterval,
  resetInterval,
  setIntervalPlan,
  startInterval,
  type IntervalPlan,
  type IntervalState,
} from "@/lib/interval";
import IntervalPanel from "./IntervalPanel";
import {
  MAX_PRESETS,
  TIMER_PRESETS_KEY,
  parseTimerPresets,
  presetIndex,
  presetText,
  removePreset,
  togglePreset,
  type TimerPreset,
} from "@/lib/timerPresets";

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

  /** Phase change in interval mode: two high beeps = work, one low = rest. */
  const chime = useCallback((kind: "work" | "rest") => {
    navigator.vibrate?.(kind === "work" ? [150, 100, 150] : [300]);
    const audio = ctx.current;
    if (!audio) return;
    const beeps = kind === "work" ? [0, 0.22] : [0];
    for (const offset of beeps) {
      const start = audio.currentTime + offset;
      const length = kind === "work" ? 0.15 : 0.45;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = kind === "work" ? 988 : 587;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + length + 0.02);
    }
  }, []);

  return { unlock, ring, chime };
}

export default function Timer() {
  const [state, setState] = useState<TimerState>(initialTimerState);
  const [now, setNow] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState(false);
  /** Countdowns whose alarm rang and that weren't restarted/reset since. */
  const [rang, setRang] = useState<number[]>([]);
  const { unlock, ring, chime } = useAlarm();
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
    setState(settleFinished(stored, t));
    setNow(t);
  };
  const [interval, setIntervalState] = useState<IntervalState>(initialIntervalState);
  const loadInterval = () => {
    try {
      const stored = parseIntervalState(localStorage.getItem(INTERVAL_KEY));
      // A run that ended while the page was closed shows as done, without a beep.
      setIntervalState(isIntervalFinished(stored, Date.now()) ? pauseInterval(stored, Date.now()) : stored);
    } catch {
      // storage blocked
    }
  };

  const [presets, setPresets] = useState<TimerPreset[]>([]);
  const [editPresets, setEditPresets] = useState(false);
  const loadPresets = () => {
    try {
      setPresets(parseTimerPresets(localStorage.getItem(TIMER_PRESETS_KEY)) ?? []);
    } catch {
      // storage blocked
    }
  };

  const [settings, setSettings] = useState<TimerSettings>(defaultTimerSettings);
  const loadSettings = () => {
    try {
      setSettings(parseTimerSettings(localStorage.getItem(TIMER_SETTINGS_KEY)));
    } catch {
      // storage blocked
    }
  };
  const [notify, setNotify] = useState<NotifySupport>("unsupported");
  const [wakeSupported, setWakeSupported] = useState(false);

  useEffect(() => {
    loadStored();
    loadPresets();
    loadInterval();
    loadSettings();
    setNotify(currentNotifySupport());
    setWakeSupported(canKeepAwake());
    setLoaded(true);
  }, []);
  // Restored from a backup, reset, or started/paused in another tab.
  useStorageChange([TIMER_KEY], loadStored);
  useStorageChange([TIMER_PRESETS_KEY], loadPresets);
  useStorageChange([INTERVAL_KEY], loadInterval);
  useStorageChange([TIMER_SETTINGS_KEY], loadSettings);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(TIMER_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // quota or blocked storage
    }
  }, [settings, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(INTERVAL_KEY, JSON.stringify(interval));
    } catch {
      // quota or blocked storage
    }
  }, [interval, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(TIMER_KEY, JSON.stringify(state));
    } catch {
      // quota or blocked storage: the timer just isn't kept
    }
  }, [state, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (presets.length) localStorage.setItem(TIMER_PRESETS_KEY, JSON.stringify(presets));
      else localStorage.removeItem(TIMER_PRESETS_KEY);
    } catch {
      // quota or blocked storage
    }
  }, [presets, loaded]);

  /** The alarm that rings again every few seconds until "Alarm aus". */
  const [alarm, setAlarm] = useState<Alarm | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  /** Rings now, keeps ringing and notifies if the tab is in the background. */
  const raiseAlarm = useCallback(
    (text: string, t: number) => {
      ring();
      setAlarm(startAlarm(text, t));
      if (settingsRef.current.notify && document.visibilityState === "hidden") void showAlarmNotification(text);
    },
    [ring],
  );
  const stopAlarm = () => {
    if (!alarm) return;
    setAlarm(null);
    void closeAlarmNotifications();
  };

  // Tick only while a clock runs or an alarm rings. Both clocks keep running
  // when another tool is shown (all tools stay mounted), so the alarm also
  // rings from there.
  const running =
    state.timers.some((t) => isCountdownRunning(t.countdown)) ||
    isStopwatchRunning(state.stopwatch) ||
    isIntervalRunning(interval) ||
    alarm !== null;
  // Keep the screen on while a countdown or interval runs (if switched on).
  // The browser drops the lock when the tab is hidden, so it is taken again
  // when the page comes back.
  const wantAwake =
    settings.keepAwake && (state.timers.some((t) => isCountdownRunning(t.countdown)) || isIntervalRunning(interval));
  useEffect(() => {
    if (!wantAwake || !canKeepAwake()) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (cancelled) void next.release();
        else lock = next;
      } catch {
        // battery saver or not allowed: the timer works without it
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [wantAwake]);

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 50);
    return () => clearInterval(id);
  }, [running]);

  // A countdown reached zero: stop it there and start the alarm (once, also
  // when several end in the same tick).
  useEffect(() => {
    const ids = finishedTimerIds(state, now);
    if (!ids.length) return;
    setState((s) => settleFinished(s, now));
    setRang((r) => [...r.filter((id) => !ids.includes(id)), ...ids]);
    raiseAlarm(alarmText(state.timers.filter((t) => ids.includes(t.id)).map((t) => t.label.trim())), now);
  }, [now, state, raiseAlarm]);

  // Repeat the alarm until it is switched off or the repeat time is over.
  useEffect(() => {
    if (!alarm) return;
    const step = alarmStep(alarm, settings.alarmRepeat, now);
    if (step === "ring") {
      ring();
      setAlarm({ ...alarm, lastRing: now });
    } else if (step === "stop") {
      setAlarm(null);
    }
  }, [now, alarm, settings.alarmRepeat, ring]);

  // Interval: chime on every phase change, ring and stop at the end. The
  // phase seen last is remembered only while running, so resuming or
  // reloading in the middle of a phase stays quiet.
  const lastPhase = useRef<number | null>(null);
  useEffect(() => {
    if (!isIntervalRunning(interval)) {
      lastPhase.current = null;
      return;
    }
    if (isIntervalFinished(interval, now)) {
      setIntervalState((s) => pauseInterval(s, now));
      raiseAlarm("Intervall fertig", now);
      return;
    }
    const phase = intervalPhase(interval.plan, intervalElapsed(interval, now));
    if (lastPhase.current !== null && phase.index !== lastPhase.current && phase.kind !== "done") chime(phase.kind);
    lastPhase.current = phase.index;
  }, [now, interval, raiseAlarm, chime]);

  const toggleInterval = () => {
    stopAlarm();
    const t = Date.now();
    setNow(t);
    if (isIntervalRunning(interval)) {
      setIntervalState((s) => pauseInterval(s, t));
    } else {
      unlock();
      setIntervalState((s) => startInterval(s, t));
    }
  };
  const resetIntervalRun = () => {
    stopAlarm();
    setIntervalState((s) => resetInterval(s));
  };
  const setPlan = (plan: IntervalPlan) => setIntervalState(setIntervalPlan(plan));

  const update = (fn: (s: TimerState, t: number) => TimerState) => {
    const t = Date.now();
    setNow(t);
    setState((s) => fn(s, t));
  };

  const setMode = (mode: TimerMode) => update((s) => ({ ...s, mode }));

  // --- Countdown (the active one of several) ---
  const { stopwatch } = state;
  const active = activeTimer(state);
  const { countdown } = active;
  const remaining = countdownRemaining(countdown, now);
  const countdownRunning = isCountdownRunning(countdown);
  const done = loaded && remaining === 0;
  const activeRang = rang.includes(active.id);
  const several = state.timers.length > 1;

  const clearRang = (id: number) => setRang((r) => r.filter((x) => x !== id));
  /** Changes the active countdown. */
  const updateActive = (fn: (c: Countdown, t: number) => Countdown) =>
    update((s, t) => updateTimer(s, s.activeId, (c) => fn(c, t)));

  /**
   * Sets a duration (and a preset's name). While the shown countdown runs,
   * it gets a new timer next to it instead of being stopped; only when no
   * more timers fit does it replace the running one, as before.
   */
  const applyDuration = (ms: number, label?: string) => {
    stopAlarm();
    if (countdownRunning && canAddTimer(state)) {
      update((s) => addTimer(s, ms, label ?? ""));
      return;
    }
    clearRang(active.id);
    update((s) => {
      const next = updateTimer(s, s.activeId, () => setCountdown(ms));
      return label === undefined ? next : renameTimer(next, s.activeId, label);
    });
  };

  const current: TimerPreset = { label: active.label.trim(), duration: countdown.duration };
  const isPreset = presetIndex(presets, current) >= 0;
  const toggleCurrentPreset = () => setPresets((p) => togglePreset(p, current));

  const selectTimer = (id: number) => update((s) => ({ ...s, activeId: id }));
  const newTimer = () => update((s) => addTimer(s, initialTimerState.timers[0].countdown.duration));
  const deleteTimer = () => {
    stopAlarm();
    clearRang(active.id);
    update((s) => removeTimer(s, s.activeId));
  };
  // Keep the active chip visible when a new timer is added or one is picked.
  const chipsRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = chipsRef.current;
    const chip = list?.querySelector<HTMLElement>("[data-active]");
    if (!list || !chip) return;
    const left = chip.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + chip.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: Math.max(0, left - 8), behavior: "smooth" });
    }
  }, [state.activeId, state.timers.length]);
  const rename = (label: string) => setState((s) => renameTimer(s, s.activeId, label));

  const submitInput = (e: React.FormEvent) => {
    e.preventDefault();
    const ms = parseDuration(input);
    setInputError(ms === null);
    if (ms === null) return;
    applyDuration(ms);
    setInput("");
  };

  // Started from the command palette ("Tee · 4:00"), usually while another
  // tool is shown. Runs inside the user's gesture, so audio can be unlocked.
  const onCommand = useRef<(detail: TimerCommandDetail) => void>(() => {});
  onCommand.current = (detail) => {
    if (!loaded) return; // stored timers not read yet
    const { command } = detail;
    if (command.type === "show") {
      detail.ok = state.timers.some((x) => x.id === command.id);
      if (detail.ok) setState((s) => ({ ...s, mode: "countdown", activeId: command.id }));
      return;
    }
    const t = Date.now();
    const next = startCountdownFromOutside(state, command.duration, command.label, t);
    detail.ok = next !== null;
    if (!next) return;
    stopAlarm();
    unlock();
    clearRang(next.activeId);
    setNow(t);
    setState(next);
  };
  useEffect(() => {
    const listener = (e: Event) => onCommand.current((e as CustomEvent<TimerCommandDetail>).detail);
    window.addEventListener(TIMER_COMMAND_EVENT, listener);
    return () => window.removeEventListener(TIMER_COMMAND_EVENT, listener);
  }, []);

  const toggleCountdown = () => {
    stopAlarm();
    if (countdownRunning) {
      updateActive(pauseCountdown);
    } else {
      unlock();
      clearRang(active.id);
      updateActive(startCountdown);
    }
  };

  const addMinute = () => updateActive((c, t) => addToCountdown(c, MINUTE, t));

  const reset = () => {
    stopAlarm();
    clearRang(active.id);
    updateActive(resetCountdown);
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
  const title = !loaded
    ? null
    : state.mode === "interval"
      ? intervalTitle(interval, now) ?? timerTitle(state, now, rang)
      : timerTitle(state, now, rang) ?? intervalTitle(interval, now);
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
    // Escape switches a ringing alarm off, whichever tool is shown.
    if (e.key === "Escape" && alarm) {
      e.preventDefault();
      stopAlarm();
      return;
    }
    if (!rootRef.current?.closest('[aria-hidden="false"]')) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(target.tagName))) return;
    const action = timerKeyAction(e.key, state.mode);
    if (!action) return;
    e.preventDefault();
    // While it rings, Space only switches the alarm off (doesn't restart).
    if (alarm && action === "toggle") {
      stopAlarm();
      return;
    }
    if (state.mode === "interval") {
      if (action === "toggle") toggleInterval();
      else if (action === "reset") resetIntervalRun();
    } else if (state.mode === "countdown") {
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

  const toggleNotify = async () => {
    if (settings.notify) {
      setSettings((s) => ({ ...s, notify: false }));
      return;
    }
    const support = await enableNotifications();
    setNotify(support);
    if (support === "ok") setSettings((s) => ({ ...s, notify: true }));
  };
  const notifyHint: Record<NotifySupport, string> = {
    ok: "Meldet sich, wenn der Tab im Hintergrund ist. Am Handy kann sie sich verspäten, solange der Browser schläft.",
    default: "Der Browser fragt beim Einschalten nach der Erlaubnis.",
    denied: "Im Browser blockiert: in den Website-Einstellungen erlauben.",
    insecure: "Nur über HTTPS oder localhost möglich.",
    unsupported: "Dieser Browser kann keine Benachrichtigungen.",
  };

  /** On/off row in the alarm settings, big enough for a finger. */
  const settingSwitch = (label: string, on: boolean, disabled: boolean, onToggle: () => void) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className="flex min-h-[44px] items-center gap-3 rounded-md text-left text-light-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-snow-100"
    >
      <span
        aria-hidden
        className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? "justify-end bg-futureOrange-500" : "justify-start bg-light-200 dark:bg-night-100"}`}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
      {label}
    </button>
  );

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
    // Bottom padding while the alarm bar is shown, so it covers nothing.
    <div ref={rootRef} className={`flex h-full w-full flex-col items-center gap-4 overflow-y-auto ${alarm ? "pb-24" : ""}`}>
      <div role="tablist" aria-label="Timer-Modus" className="flex w-full max-w-sm gap-1 rounded-lg bg-light-100 p-1 dark:bg-night-200">
        {tab("countdown", "Countdown")}
        {tab("interval", "Intervall")}
        {tab("stopwatch", "Stoppuhr")}
      </div>

      {state.mode === "countdown" ? (
        <section aria-label="Countdown" className="flex w-full max-w-sm flex-col items-center gap-4">
          {several && (
            // data-no-swipe: the chips scroll sideways on narrow screens without flipping the tool.
            <ul ref={chipsRef} data-no-swipe aria-label="Alle Timer" className="-mx-1 flex w-full flex-row gap-2 overflow-x-auto px-1 pb-1">
              {state.timers.map((t) => {
                const left = countdownRemaining(t.countdown, now);
                const isActive = t.id === active.id;
                const alarm = rang.includes(t.id) && left === 0;
                return (
                  <li key={t.id} className="shrink-0" data-active={isActive || undefined}>
                    <button
                      type="button"
                      onClick={() => selectTimer(t.id)}
                      aria-pressed={isActive}
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${isActive
                        ? "border-futureOrange-500 bg-futureOrange-500/10 text-futureOrange-600 dark:text-futureOrange-500"
                        : "border-light-200 text-light-600 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-200"
                        } ${alarm ? "animate-pulse" : ""}`}
                    >
                      <span className="max-w-[8rem] truncate font-semibold">{timerName(state, t.id)}</span>
                      <span className="font-mono tabular-nums">
                        {isCountdownRunning(t.countdown) ? "▶ " : ""}
                        {formatDuration(left, "up")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="flex w-full gap-2">
            <label className="flex-1">
              <span className="sr-only">Name des Timers</span>
              <input
                value={active.label}
                onChange={(e) => rename(e.target.value)}
                maxLength={MAX_LABEL_LENGTH}
                placeholder={several ? `Name für ${timerName(state, active.id)}` : "Name, z. B. Nudeln"}
                className="w-full rounded-md border border-light-200 bg-white px-3 py-2 text-sm touch:text-base text-light-900 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50"
              />
            </label>
            {several && (
              <button
                type="button"
                onClick={deleteTimer}
                aria-label={`„${timerName(state, active.id)}“ entfernen`}
                title="Diesen Timer entfernen"
                className={`${secondaryButton} px-3`}
              >
                ✕
              </button>
            )}
            <button
              type="button"
              onClick={newTimer}
              disabled={!canAddTimer(state)}
              title={canAddTimer(state) ? "Weiteren Timer anlegen, der parallel laufen kann" : `Höchstens ${MAX_TIMERS} Timer`}
              className={secondaryButton}
            >
              + Timer
            </button>
          </div>

          <output
            aria-label="Verbleibende Zeit"
            className={`block font-mono text-6xl font-bold leading-none tabular-nums ${done ? "animate-pulse text-futureOrange-600 dark:text-futureOrange-500" : "text-light-900 dark:text-snow-50"}`}
          >
            {formatDuration(remaining, "up")}
          </output>
          <p aria-live="assertive" className="-mt-2 h-5 text-sm font-semibold text-futureOrange-600 dark:text-futureOrange-500">
            {done && (activeRang ? "Zeit abgelaufen!" : "Abgelaufen")}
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

          {presets.length > 0 && (
            <div className="flex w-full flex-col gap-1">
              <div className="flex items-center justify-between text-xs text-light-500 dark:text-snow-300">
                <span>Eigene Vorlagen</span>
                <button
                  type="button"
                  onClick={() => setEditPresets((e) => !e)}
                  aria-pressed={editPresets}
                  className="min-h-[40px] px-1 font-semibold hover:text-futureOrange-600"
                >
                  {editPresets ? "Fertig" : "Bearbeiten"}
                </button>
              </div>
              <ul aria-label="Eigene Vorlagen" className="flex flex-wrap gap-2">
                {presets.map((p, i) => (
                  <li key={`${p.label}-${p.duration}`}>
                    {editPresets ? (
                      <button
                        type="button"
                        onClick={() => setPresets((list) => removePreset(list, i))}
                        aria-label={`Vorlage ${presetText(p)} löschen`}
                        className="min-h-[40px] rounded-full border border-dashed border-futureOrange-500 px-3 text-sm font-semibold text-futureOrange-600 dark:text-futureOrange-500"
                      >
                        ✕ {presetText(p)}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => applyDuration(p.duration, p.label)}
                        className="min-h-[40px] rounded-full border border-light-200 bg-white px-3 text-sm font-semibold text-light-700 hover:border-futureOrange-500 dark:border-night-100 dark:bg-night-300 dark:text-snow-100"
                      >
                        {presetText(p)}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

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
          <div className="-mt-2 flex min-h-[40px] w-full items-center justify-center gap-3 text-xs text-light-500 dark:text-snow-300">
            <span>
              {inputError ? "Bitte Minuten (7, 1,5) oder m:ss / h:mm:ss eingeben, höchstens 24 h." : `Eingestellt: ${formatDuration(countdown.duration)}`}
            </span>
            {!inputError && (isPreset || presets.length < MAX_PRESETS) && (
              <button
                type="button"
                onClick={toggleCurrentPreset}
                aria-pressed={isPreset}
                title={isPreset ? "Aus den eigenen Vorlagen entfernen" : "Name und Dauer als eigene Vorlage merken"}
                className="min-h-[40px] px-1 font-semibold text-futureOrange-600 hover:underline dark:text-futureOrange-500"
              >
                {isPreset ? "★ Vorlage" : "☆ Als Vorlage merken"}
              </button>
            )}
          </div>

        </section>
      ) : state.mode === "interval" ? (
        <IntervalPanel
          interval={interval}
          now={now}
          loaded={loaded}
          onToggle={toggleInterval}
          onReset={resetIntervalRun}
          onPlan={setPlan}
          primaryButton={primaryButton}
          secondaryButton={secondaryButton}
        />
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
      {state.mode !== "stopwatch" && (
        <details className="w-full max-w-sm rounded-lg border border-light-200 text-sm dark:border-night-100">
          <summary className="flex min-h-[44px] cursor-pointer items-center px-3 text-light-600 dark:text-snow-200">
            Alarm: {settings.alarmRepeat ? `${repeatText(settings.alarmRepeat)} wiederholen` : "einmal"}
            {settings.notify ? " · Benachrichtigung an" : ""}
            {settings.keepAwake ? " · Bildschirm an" : ""}
          </summary>
          <div className="flex flex-col gap-3 px-3 pb-3">
            <div role="group" aria-label="Alarm wiederholen" className="grid grid-cols-4 gap-1">
              {ALARM_REPEAT_CHOICES.map((ms) => (
                <button
                  key={ms}
                  type="button"
                  aria-pressed={settings.alarmRepeat === ms}
                  onClick={() => setSettings((s) => ({ ...s, alarmRepeat: ms }))}
                  className={`min-h-[40px] rounded-md border px-2 text-sm font-semibold transition-colors ${settings.alarmRepeat === ms
                    ? "border-futureOrange-500 text-futureOrange-600 dark:text-futureOrange-500"
                    : "border-light-200 text-light-600 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-200"
                    }`}
                >
                  {repeatText(ms)}
                </button>
              ))}
            </div>
            {settingSwitch(
              "Benachrichtigen, wenn der Tab im Hintergrund ist",
              settings.notify,
              !settings.notify && (notify === "insecure" || notify === "unsupported" || notify === "denied"),
              () => void toggleNotify(),
            )}
            <p className="-mt-2 text-xs text-light-500 dark:text-snow-300">{notifyHint[notify]}</p>
            {settingSwitch(
              "Bildschirm anlassen, solange ein Timer läuft",
              settings.keepAwake,
              !settings.keepAwake && !wakeSupported,
              () => setSettings((s) => ({ ...s, keepAwake: !s.keepAwake })),
            )}
            <p className="-mt-2 text-xs text-light-500 dark:text-snow-300">
              {wakeSupported
                ? "Am Handy die sicherste Art, den Alarm pünktlich zu hören."
                : "Geht nur über HTTPS oder localhost in einem aktuellen Browser."}
            </p>
          </div>
        </details>
      )}
      <p className="text-xs text-light-500 touch:hidden dark:text-snow-300">
        Tastatur: <kbd>Leertaste</kbd> Start/Pause · <kbd>R</kbd> Zurücksetzen
        {state.mode === "countdown" ? <> · <kbd>+</kbd> 1 min</> : state.mode === "stopwatch" ? <> · <kbd>L</kbd> Runde</> : null}
        {" · "}<kbd>Esc</kbd> Alarm aus
      </p>
      {alarm &&
        // Outside the tool pages, so it can be switched off from every tool.
        createPortal(
          <div
            role="alert"
            className="fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <div className="flex w-full max-w-sm items-center gap-3 rounded-xl bg-futureOrange-500 p-3 text-white shadow-lg">
              <span className="flex-1 font-semibold">⏰ {alarm.text}</span>
              <button
                type="button"
                onClick={stopAlarm}
                className="min-h-[44px] rounded-lg bg-white px-4 text-sm font-bold text-futureOrange-600"
              >
                Alarm aus
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
