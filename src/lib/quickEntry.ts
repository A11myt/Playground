/**
 * Quick entry in the command palette: a typed line becomes an action
 * instead of a search.
 *
 * - Timer: `t 5`, `t 2:30 Tee`, `timer 1,5 Nudeln` (duration like in the
 *   Timer tool: minutes, `m:ss` or `h:mm:ss`, then an optional name).
 * - Task: `+ Milch kaufen`, optionally with `!hoch`/`!h`/`!3`,
 *   `!mittel`/`!m`/`!2`, `!niedrig`/`!n`/`!1` and a due date `@heute`,
 *   `@morgen`, `@übermorgen`, `@fr`/`@freitag` (next such day, today
 *   counts), `@24.12.`/`@24.12.2027` or `@2026-12-24`. Markers may stand
 *   anywhere; the rest is the task text.
 */
import { MAX_LABEL_LENGTH, parseDuration } from "./timer";
import { localIsoDate, parseDueDate, type Priority } from "./prioList";

export type QuickEntry =
  | { kind: "timer"; duration: number; label: string }
  | { kind: "task"; text: string; priority: Priority; due?: string }
  /** Looks like a quick entry but is incomplete or wrong; `hint` says why. */
  | { kind: "invalid"; hint: string };

const PRIORITIES: Record<string, Priority> = {
  hoch: 3, h: 3, "3": 3,
  mittel: 2, m: 2, "2": 2,
  niedrig: 1, n: 1, "1": 1,
};

const WEEKDAYS = ["so", "mo", "di", "mi", "do", "fr", "sa"];
const WEEKDAY_NAMES = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];

const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Due date from a `@…` word (without the @), or undefined if unknown. */
export function parseDueWord(word: string, now: Date): string | undefined {
  const w = word.toLowerCase().replace(/ü/g, "ue");
  if (w === "heute") return localIsoDate(now);
  if (w === "morgen") return localIsoDate(addDays(now, 1));
  if (w === "uebermorgen") return localIsoDate(addDays(now, 2));
  let day = WEEKDAYS.indexOf(w);
  if (day < 0) day = WEEKDAY_NAMES.indexOf(w);
  if (day >= 0) return localIsoDate(addDays(now, (day - now.getDay() + 7) % 7));
  const iso = parseDueDate(w);
  if (iso) return iso;
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})?$/.exec(w);
  if (!m) return undefined;
  const pad = (n: string) => n.padStart(2, "0");
  const thisYear = `${now.getFullYear()}-${pad(m[2])}-${pad(m[1])}`;
  if (m[3]) return parseDueDate(`${m[3]}-${pad(m[2])}-${pad(m[1])}`);
  // Without a year: the next such date (24.12. typed in January = this year,
  // 5.1. typed in December = next year).
  const valid = parseDueDate(thisYear);
  if (!valid) return undefined;
  return valid < localIsoDate(now) ? parseDueDate(`${now.getFullYear() + 1}-${pad(m[2])}-${pad(m[1])}`) : valid;
}

/** Parses the palette input; null if it is a normal search. */
export function parseQuickEntry(input: string, now: Date): QuickEntry | null {
  const text = input.trim();

  // Only digits after "t " make it a timer, so "t cutter" stays a search.
  const timer = /^(?:t|timer)\s+([\d.,:]+)(?:\s+(.*))?$/i.exec(text);
  if (timer) {
    const duration = parseDuration(timer[1]);
    if (duration === null) return { kind: "invalid", hint: "Dauer wie im Timer: 5, 1,5, 2:30 oder 1:00:00 (höchstens 24 h)" };
    return { kind: "timer", duration, label: (timer[2] ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_LENGTH) };
  }

  if (!text.startsWith("+")) return null;
  let priority: Priority = 2;
  let due: string | undefined;
  const words: string[] = [];
  for (const word of text.slice(1).trim().split(/\s+/).filter(Boolean)) {
    if (word.length > 1 && word.startsWith("!") && PRIORITIES[word.slice(1).toLowerCase()] !== undefined) {
      priority = PRIORITIES[word.slice(1).toLowerCase()];
    } else if (word.length > 1 && word.startsWith("@")) {
      const parsed = parseDueWord(word.slice(1), now);
      if (!parsed) return { kind: "invalid", hint: `Datum „${word}“ unbekannt: @heute, @morgen, @fr, @24.12.` };
      due = parsed;
    } else {
      words.push(word);
    }
  }
  if (!words.length) return { kind: "invalid", hint: "Aufgabe eintippen, z. B. „+ Milch kaufen !hoch @morgen“" };
  return { kind: "task", text: words.join(" "), priority, ...(due ? { due } : {}) };
}
