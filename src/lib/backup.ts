// Everything the Playground keeps in localStorage, grouped by tool ("areas"),
// plus the backup format. Pure logic without React or `window`, so it can be
// tested; the dialog in src/components/molecules/DataDialog.tsx uses it.
import { CALC_HISTORY_KEY, parseHistory } from "./calculatorHistory";
import { PIZZA_STORAGE_KEY, parseStoredOffers, EMPTY_PIZZA } from "./pizza";
import { PRIO_STORAGE_KEY, daysUntil, localIsoDate, mergePrioItems, parsePrioItems, serializePrioItems } from "./prioList";
import { THEME_STORAGE_KEY, parseStoredTheme } from "./theme";
import { TIMER_KEY, formatDuration, parseTimerState } from "./timer";
import { TIMER_PRESETS_KEY, mergePresets, parseTimerPresets } from "./timerPresets";
import { DEFAULT_ALARM_REPEAT, TIMER_SETTINGS_KEY, parseTimerSettings, repeatText } from "./alarm";
import { INTERVAL_KEY, parseIntervalState, planText } from "./interval";
import {
  WEATHER_FAVORITES_KEY,
  WEATHER_STORAGE_KEY,
  WEATHER_UNIT_KEY,
  MAX_FAVORITES,
  mergeFavorites,
  parseStoredFavorites,
  parseStoredPlace,
  parseStoredUnit,
} from "./weather";

/** Raw localStorage values by key; a missing key means "nothing stored". */
export type StoredValues = Record<string, string>;

export interface DataArea {
  id: string;
  label: string;
  /** Tool number for a link to the tool; absent for app-wide settings. */
  tool?: number;
  keys: readonly string[];
  /** True if `raw` is something the tool can read back for this key. */
  isValid: (key: string, raw: string) => boolean;
  /** Short German summary of what is stored, e.g. "5 Aufgaben, 2 erledigt". */
  summarize: (values: StoredValues) => string;
  /**
   * Optional "Zusammenführen": combines this device's values with a backup's
   * instead of replacing them. Returns the values to write (keys left out stay
   * as they are) and a short German description of what changes.
   */
  merge?: (current: StoredValues, incoming: StoredValues) => MergeResult;
}

export interface MergeResult {
  values: StoredValues;
  /** E.g. "2 neue Aufgaben, 1 als erledigt übernommen" or "Nichts Neues". */
  summary: string;
}

const isJson = (raw: string): boolean => {
  try {
    JSON.parse(raw);
    return true;
  } catch {
    return false;
  }
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const DATA_AREAS: readonly DataArea[] = [
  {
    id: "prio-list",
    label: "Prio List",
    tool: 3,
    keys: [PRIO_STORAGE_KEY],
    isValid: (_key, raw) => parsePrioItems(raw) !== null,
    summarize: (values) => {
      const items = parsePrioItems(values[PRIO_STORAGE_KEY] ?? null) ?? [];
      const done = items.filter((i) => i.done).length;
      return done ? `${plural(items.length, "Aufgabe", "Aufgaben")}, ${done} erledigt` : plural(items.length, "Aufgabe", "Aufgaben");
    },
    merge: (current, incoming): MergeResult => {
      const theirs = parsePrioItems(incoming[PRIO_STORAGE_KEY] ?? null);
      if (theirs === null) return { values: {}, summary: "Nichts Neues" };
      const mine = parsePrioItems(current[PRIO_STORAGE_KEY] ?? null) ?? [];
      const { items, added, updated } = mergePrioItems(mine, theirs);
      const parts: string[] = [];
      if (added) parts.push(plural(added, "neue Aufgabe", "neue Aufgaben"));
      if (updated) parts.push(`${plural(updated, "Aufgabe", "Aufgaben")} ergänzt (erledigt/fällig)`);
      return { values: { [PRIO_STORAGE_KEY]: serializePrioItems(items) }, summary: parts.join(", ") || "Nichts Neues" };
    },
  },
  {
    id: "calculator",
    label: "Calculator",
    tool: 5,
    keys: [CALC_HISTORY_KEY],
    isValid: (_key, raw) => isJson(raw) && Array.isArray(JSON.parse(raw)),
    summarize: (values) => `Verlauf: ${plural(parseHistory(values[CALC_HISTORY_KEY] ?? null).length, "Rechnung", "Rechnungen")}`,
  },
  {
    id: "pizza-calc",
    label: "Pizza Calc",
    tool: 6,
    keys: [PIZZA_STORAGE_KEY],
    isValid: (_key, raw) => parseStoredOffers(raw) !== null,
    summarize: (values) => {
      const offers = parseStoredOffers(values[PIZZA_STORAGE_KEY] ?? null);
      const filled = offers?.filter((o) => JSON.stringify(o) !== JSON.stringify(EMPTY_PIZZA)).length ?? 0;
      return filled ? `${plural(filled, "Angebot", "Angebote")} eingegeben` : "Keine Eingaben";
    },
  },
  {
    id: "weather",
    label: "Weather",
    tool: 9,
    keys: [WEATHER_STORAGE_KEY, WEATHER_FAVORITES_KEY, WEATHER_UNIT_KEY],
    isValid: (key, raw) => {
      if (key === WEATHER_STORAGE_KEY) return parseStoredPlace(raw) !== null;
      if (key === WEATHER_UNIT_KEY) return raw === "C" || raw === "F";
      return isJson(raw) && Array.isArray(JSON.parse(raw));
    },
    summarize: (values) => {
      const place = parseStoredPlace(values[WEATHER_STORAGE_KEY] ?? null);
      const favorites = parseStoredFavorites(values[WEATHER_FAVORITES_KEY] ?? null);
      const parts = [place ? place.name : "Kein Ort"];
      if (favorites.length) parts.push(`${plural(favorites.length, "gemerkter Ort", "gemerkte Orte")}`);
      if (values[WEATHER_UNIT_KEY] !== undefined) parts.push(`°${parseStoredUnit(values[WEATHER_UNIT_KEY])}`);
      return parts.join(", ");
    },
    // Saved places are combined; the current place and the unit stay as they
    // are here, unless this device has none yet.
    merge: (current, incoming) => {
      const values: StoredValues = {};
      const parts: string[] = [];
      for (const key of [WEATHER_STORAGE_KEY, WEATHER_UNIT_KEY]) {
        if (current[key] === undefined && incoming[key] !== undefined) {
          values[key] = incoming[key];
          if (key === WEATHER_STORAGE_KEY) parts.push(`Ort ${parseStoredPlace(incoming[key])?.name ?? ""}`.trim());
        }
      }
      if (incoming[WEATHER_FAVORITES_KEY] !== undefined) {
        const mine = parseStoredFavorites(current[WEATHER_FAVORITES_KEY] ?? null);
        const { places, added, skipped } = mergeFavorites(mine, parseStoredFavorites(incoming[WEATHER_FAVORITES_KEY]));
        if (added) {
          values[WEATHER_FAVORITES_KEY] = JSON.stringify(places);
          parts.push(plural(added, "neuer gemerkter Ort", "neue gemerkte Orte"));
        }
        if (skipped) parts.push(`${skipped} ${skipped === 1 ? "passt" : "passen"} nicht mehr (max. ${MAX_FAVORITES})`);
      }
      return { values, summary: parts.join(", ") || "Nichts Neues" };
    },
  },
  {
    id: "timer",
    label: "Timer",
    tool: 10,
    keys: [TIMER_KEY, TIMER_PRESETS_KEY, INTERVAL_KEY, TIMER_SETTINGS_KEY],
    isValid: (key, raw) =>
      key === TIMER_PRESETS_KEY
        ? parseTimerPresets(raw) !== null
        : isJson(raw) && typeof JSON.parse(raw) === "object" && JSON.parse(raw) !== null,
    summarize: (values) => {
      const state = parseTimerState(values[TIMER_KEY] ?? null);
      const parts =
        state.timers.length === 1
          ? [`Countdown ${formatDuration(state.timers[0].countdown.duration)}`]
          : [`${state.timers.length} Countdowns`];
      const laps = state.stopwatch.laps.length;
      if (laps) parts.push(plural(laps, "Runde", "Runden"));
      const presets = parseTimerPresets(values[TIMER_PRESETS_KEY] ?? null) ?? [];
      if (presets.length) parts.push(plural(presets.length, "Vorlage", "Vorlagen"));
      const interval = values[INTERVAL_KEY] ? parseIntervalState(values[INTERVAL_KEY]) : null;
      if (interval) parts.push(`Intervall ${planText(interval.plan)}`);
      const settings = parseTimerSettings(values[TIMER_SETTINGS_KEY] ?? null);
      if (settings.alarmRepeat !== DEFAULT_ALARM_REPEAT) parts.push(settings.alarmRepeat ? `Alarm ${repeatText(settings.alarmRepeat)}` : "Alarm einmal");
      if (settings.notify) parts.push("Benachrichtigung an");
      if (settings.keepAwake) parts.push("Bildschirm bleibt an");
      if (state.timers.some((t) => t.countdown.endAt !== null) || state.stopwatch.startAt !== null || interval?.startAt != null) parts.push("läuft");
      return parts.join(", ");
    },
    // Merging takes over new presets; the timers on this device keep running.
    merge: (current, incoming): MergeResult => {
      const theirs = parseTimerPresets(incoming[TIMER_PRESETS_KEY] ?? null);
      if (!theirs?.length) return { values: {}, summary: "Nichts Neues" };
      const { presets, added } = mergePresets(parseTimerPresets(current[TIMER_PRESETS_KEY] ?? null) ?? [], theirs);
      if (!added) return { values: {}, summary: "Nichts Neues" };
      return { values: { [TIMER_PRESETS_KEY]: JSON.stringify(presets) }, summary: plural(added, "neue Vorlage", "neue Vorlagen") };
    },
  },
  {
    id: "theme",
    label: "Darstellung",
    keys: [THEME_STORAGE_KEY],
    isValid: (_key, raw) => raw === "light" || raw === "dark",
    summarize: (values) => {
      const theme = parseStoredTheme(values[THEME_STORAGE_KEY]);
      return theme === "dark" ? "Dunkel (fest gewählt)" : theme === "light" ? "Hell (fest gewählt)" : "Folgt dem System";
    },
  },
];

export const ALL_KEYS: readonly string[] = DATA_AREAS.flatMap((a) => a.keys);

/** The stored values of one area (only keys that are actually set). */
export function areaValues(area: DataArea, values: StoredValues): StoredValues {
  const result: StoredValues = {};
  for (const key of area.keys) if (values[key] !== undefined) result[key] = values[key];
  return result;
}

export const hasData = (area: DataArea, values: StoredValues) => area.keys.some((k) => values[k] !== undefined);

/** Approximate size in bytes (UTF-16 like localStorage counts it, key + value). */
export function storedSize(values: StoredValues): number {
  return Object.entries(values).reduce((sum, [k, v]) => sum + (k.length + v.length) * 2, 0);
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
}

/** Reads all known keys from a Storage-like object; unknown keys are ignored. */
export function readStoredValues(storage: Pick<Storage, "getItem">): StoredValues {
  const values: StoredValues = {};
  for (const key of ALL_KEYS) {
    const raw = storage.getItem(key);
    if (raw !== null) values[key] = raw;
  }
  return values;
}

/** Removes every key of the area. */
export function resetArea(area: DataArea, storage: Pick<Storage, "removeItem">): void {
  for (const key of area.keys) storage.removeItem(key);
}

// --- Backup file ---------------------------------------------------------------

export const BACKUP_APP = "playground";
export const BACKUP_VERSION = 1;

/**
 * A backup keeps the raw localStorage strings, so every tool reads them back
 * with its own parser and old formats stay readable.
 */
export interface Backup {
  app: typeof BACKUP_APP;
  version: number;
  /** ISO timestamp of the export. */
  createdAt: string;
  data: StoredValues;
}

export function createBackup(values: StoredValues, now: Date): Backup {
  const data: StoredValues = {};
  for (const key of ALL_KEYS) if (values[key] !== undefined) data[key] = values[key];
  return { app: BACKUP_APP, version: BACKUP_VERSION, createdAt: now.toISOString(), data };
}

export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup, null, 2);
}

/** `playground-backup-2026-12-07.json` (local date). */
export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `playground-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

/** What a backup contains for one area, as shown before importing. */
export interface AreaPreview {
  area: DataArea;
  /** Valid values from the backup (may be empty: the area was empty when exported). */
  values: StoredValues;
  /** Keys the backup has for this area but the tool could not read; they are skipped. */
  invalidKeys: string[];
}

export type ParsedBackup =
  | { ok: true; backup: Backup; areas: AreaPreview[] }
  | { ok: false; error: string };

/** Reads a backup file's text and checks every value with the tool's own parser. */
export function parseBackup(text: string): ParsedBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "Keine gültige JSON-Datei." };
  }
  if (typeof data !== "object" || data === null || (data as Record<string, unknown>).app !== BACKUP_APP) {
    return { ok: false, error: "Das ist keine Playground-Sicherung." };
  }
  const v = data as Record<string, unknown>;
  if (typeof v.version !== "number" || v.version > BACKUP_VERSION) {
    return { ok: false, error: "Diese Sicherung stammt aus einer neueren Version des Playgrounds." };
  }
  if (typeof v.data !== "object" || v.data === null || Array.isArray(v.data)) {
    return { ok: false, error: "Die Sicherung enthält keine Daten." };
  }
  const raw = v.data as Record<string, unknown>;
  const createdAt = typeof v.createdAt === "string" && !Number.isNaN(Date.parse(v.createdAt)) ? v.createdAt : "";
  const clean: StoredValues = {};
  const areas: AreaPreview[] = DATA_AREAS.map((area) => {
    const values: StoredValues = {};
    const invalidKeys: string[] = [];
    for (const key of area.keys) {
      const value = raw[key];
      if (value === undefined) continue;
      if (typeof value === "string" && area.isValid(key, value)) {
        values[key] = value;
        clean[key] = value;
      } else {
        invalidKeys.push(key);
      }
    }
    return { area, values, invalidKeys };
  });
  return { ok: true, backup: { app: BACKUP_APP, version: v.version, createdAt, data: clean }, areas };
}

export const canMerge = (area: DataArea): boolean => area.merge !== undefined;

/** What merging the backup's values of `area` into `current` would change. */
export function previewMerge(area: DataArea, backup: Backup, current: StoredValues): MergeResult | null {
  if (!area.merge) return null;
  return area.merge(areaValues(area, current), areaValues(area, backup.data));
}

/**
 * Takes the chosen areas from the backup. Normally they are replaced: an area
 * that was empty in the backup ends up empty here too. Areas in `mergeIds`
 * that support it are merged instead (nothing here gets lost). Areas not
 * chosen stay untouched. Returns the keys that were written or removed.
 */
export function applyBackup(
  backup: Backup,
  areaIds: readonly string[],
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  mergeIds: readonly string[] = []
): string[] {
  const changed: string[] = [];
  for (const area of DATA_AREAS) {
    if (!areaIds.includes(area.id)) continue;
    const merged = mergeIds.includes(area.id) ? previewMerge(area, backup, readStoredValues(storage)) : null;
    if (merged) {
      for (const [key, value] of Object.entries(merged.values)) {
        storage.setItem(key, value);
        changed.push(key);
      }
      continue;
    }
    for (const key of area.keys) {
      const value = backup.data[key];
      if (value === undefined) storage.removeItem(key);
      else storage.setItem(key, value);
      changed.push(key);
    }
  }
  return changed;
}

// --- Reminder: when was the last backup? ---------------------------------------

/** Per device and not part of a backup (it describes this browser, not the data). */
export const LAST_BACKUP_KEY = "playground.lastBackup";
/** After this many days the navbar button gets a dot and the dialog a hint. */
export const BACKUP_REMINDER_DAYS = 30;

export interface LastBackup {
  /** ISO timestamp. */
  at: string;
  /** Downloaded as a file or carried over with a transfer link. */
  via: "file" | "link";
}

export function parseLastBackup(raw: string | null): LastBackup | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (typeof v?.at !== "string" || Number.isNaN(Date.parse(v.at))) return null;
    return { at: v.at, via: v.via === "link" ? "link" : "file" };
  } catch {
    return null;
  }
}

export function serializeLastBackup(last: LastBackup): string {
  return JSON.stringify(last);
}

/** Calendar days (local time) since the last backup; 0 = today. */
export function daysSinceBackup(last: LastBackup, now: Date): number {
  return Math.max(0, -daysUntil(localIsoDate(new Date(last.at)), localIsoDate(now)));
}

/** "Noch nie gesichert." / "Zuletzt gesichert: heute (Datei)." / "… vor 12 Tagen (Link)." */
export function lastBackupText(last: LastBackup | null, now: Date): string {
  if (!last) return "Noch nie gesichert.";
  const days = daysSinceBackup(last, now);
  const when = days === 0 ? "heute" : days === 1 ? "gestern" : `vor ${days} Tagen`;
  return `Zuletzt gesichert: ${when} (${last.via === "link" ? "Übertragungs-Link" : "Datei"}).`;
}

/**
 * Remind only if there is something to lose and a backup was made before but
 * is old. Never having made one is shown in the dialog, without a dot, so a
 * first visit does not start with a warning.
 */
export function needsBackupReminder(last: LastBackup | null, now: Date, anyData: boolean): boolean {
  return anyData && last !== null && daysSinceBackup(last, now) >= BACKUP_REMINDER_DAYS;
}
