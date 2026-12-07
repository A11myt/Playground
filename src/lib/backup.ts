// Everything the Playground keeps in localStorage, grouped by tool ("areas"),
// plus the backup format. Pure logic without React or `window`, so it can be
// tested; the dialog in src/components/molecules/DataDialog.tsx uses it.
import { CALC_HISTORY_KEY, parseHistory } from "./calculatorHistory";
import { PIZZA_STORAGE_KEY, parseStoredOffers, EMPTY_PIZZA } from "./pizza";
import { PRIO_STORAGE_KEY, parsePrioItems } from "./prioList";
import { THEME_STORAGE_KEY, parseStoredTheme } from "./theme";
import { TIMER_KEY, formatDuration, parseTimerState } from "./timer";
import {
  WEATHER_FAVORITES_KEY,
  WEATHER_STORAGE_KEY,
  WEATHER_UNIT_KEY,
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
  },
  {
    id: "timer",
    label: "Timer",
    tool: 10,
    keys: [TIMER_KEY],
    isValid: (_key, raw) => isJson(raw) && typeof JSON.parse(raw) === "object" && JSON.parse(raw) !== null,
    summarize: (values) => {
      const state = parseTimerState(values[TIMER_KEY] ?? null);
      const parts = [`Countdown ${formatDuration(state.countdown.duration)}`];
      const laps = state.stopwatch.laps.length;
      if (laps) parts.push(plural(laps, "Runde", "Runden"));
      if (state.countdown.endAt !== null || state.stopwatch.startAt !== null) parts.push("läuft");
      return parts.join(", ");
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

/**
 * Replaces the chosen areas with the backup's content. An area that was empty
 * in the backup ends up empty here too; areas not chosen stay untouched.
 */
export function applyBackup(
  backup: Backup,
  areaIds: readonly string[],
  storage: Pick<Storage, "setItem" | "removeItem">
): string[] {
  const changed: string[] = [];
  for (const area of DATA_AREAS) {
    if (!areaIds.includes(area.id)) continue;
    for (const key of area.keys) {
      const value = backup.data[key];
      if (value === undefined) storage.removeItem(key);
      else storage.setItem(key, value);
      changed.push(key);
    }
  }
  return changed;
}
