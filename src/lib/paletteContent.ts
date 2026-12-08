/**
 * Entries for the command palette built from what the tools have stored:
 * timer templates, running countdowns, remembered weather places and open
 * tasks. Read from storage when the palette opens; pure apart from that.
 */
import type { PaletteEntry } from "./commandPalette";
import { PRIO_STORAGE_KEY, dueLabel, localIsoDate, parsePrioItems, sortPrioItems } from "./prioList";
import { TIMER_KEY, countdownRemaining, formatDuration, parseTimerState, runningTimers, timerName } from "./timer";
import { TIMER_PRESETS_KEY, parseTimerPresets, presetText } from "./timerPresets";
import { WEATHER_FAVORITES_KEY, parseStoredFavorites, type Place } from "./weather";

export type ContentAction =
  | { kind: "timer-start"; duration: number; label: string }
  | { kind: "timer-show"; id: number }
  | { kind: "weather"; place: Place }
  | { kind: "task"; id: number };

export interface ContentEntry extends PaletteEntry {
  action: ContentAction;
}

const PRIORITY_TEXT = { 3: "Hoch", 2: "Mittel", 1: "Niedrig" } as const;

function read(storage: Pick<Storage, "getItem">, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null; // storage blocked
  }
}

export function contentEntries(storage: Pick<Storage, "getItem">, now: Date): ContentEntry[] {
  const entries: ContentEntry[] = [];
  const t = now.getTime();

  // Running countdowns first: they are what one most likely looks for.
  const state = parseTimerState(read(storage, TIMER_KEY));
  for (const timer of runningTimers(state, t)) {
    const name = timerName(state, timer.id);
    entries.push({
      id: `timer:${timer.id}`,
      title: `${name}: noch ${formatDuration(countdownRemaining(timer.countdown, t), "up")}`,
      hint: "Läuft · im Timer anzeigen",
      keywords: ["timer", "countdown", "laeuft"],
      badge: "Timer",
      action: { kind: "timer-show", id: timer.id },
    });
  }

  for (const preset of parseTimerPresets(read(storage, TIMER_PRESETS_KEY)) ?? []) {
    entries.push({
      id: `preset:${preset.label}:${preset.duration}`,
      title: `${presetText(preset)} starten`,
      hint: "Timer-Vorlage · läuft im Hintergrund, du bleibst hier",
      keywords: ["timer", "vorlage", "countdown", "starten"],
      badge: "Timer",
      action: { kind: "timer-start", duration: preset.duration, label: preset.label },
    });
  }

  for (const place of parseStoredFavorites(read(storage, WEATHER_FAVORITES_KEY))) {
    entries.push({
      id: `place:${place.latitude},${place.longitude}`,
      title: `Wetter in ${place.name}`,
      hint: place.detail || "Gemerkter Ort",
      keywords: ["wetter", "weather", "ort", "vorhersage"],
      badge: "Ort",
      action: { kind: "weather", place },
    });
  }

  // Open tasks only while searching, otherwise they would flood the list.
  const today = localIsoDate(now);
  const items = parsePrioItems(read(storage, PRIO_STORAGE_KEY)) ?? [];
  for (const item of sortPrioItems(items).filter((i) => !i.done)) {
    const due = item.due ? ` · ${dueLabel(item.due, today).text}` : "";
    entries.push({
      id: `task:${item.id}`,
      title: item.text,
      hint: `Aufgabe · ${PRIORITY_TEXT[item.priority]}${due}`,
      keywords: ["aufgabe", "todo"],
      badge: "Aufgabe",
      onlyWhenSearching: true,
      action: { kind: "task", id: item.id },
    });
  }
  return entries;
}
