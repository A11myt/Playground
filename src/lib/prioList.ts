export type Priority = 1 | 2 | 3;

export interface PrioItem {
  id: number;
  text: string;
  priority: Priority;
  done: boolean;
  /** Optional due date as `YYYY-MM-DD` (local calendar day, no time). */
  due?: string;
}

export const PRIO_STORAGE_KEY = "prioList.items";

export const DEFAULT_PRIO_ITEMS: PrioItem[] = [
  { id: 1, text: "Portfolio-Projekt aufräumen", priority: 3, done: false },
  { id: 2, text: "Storybook-Stories schreiben", priority: 2, done: false },
  { id: 3, text: "Kaffee holen", priority: 1, done: true },
];

function isPrioItem(value: unknown): value is PrioItem {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "number" &&
    Number.isFinite(v.id) &&
    typeof v.text === "string" &&
    (v.priority === 1 || v.priority === 2 || v.priority === 3) &&
    typeof v.done === "boolean"
  );
}

/**
 * Parses the stored JSON. Returns `null` if nothing usable is stored (missing,
 * broken JSON, wrong shape), so the caller can fall back to the defaults.
 * Single invalid entries are dropped instead of discarding the whole list.
 */
export function parsePrioItems(raw: string | null): PrioItem[] | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(data)) return null;
  return data.filter(isPrioItem).map(({ id, text, priority, done, due }) => {
    const item: PrioItem = { id, text, priority, done };
    const validDue = parseDueDate(due);
    if (validDue) item.due = validDue;
    return item;
  });
}

export function serializePrioItems(items: PrioItem[]): string {
  return JSON.stringify(items);
}

export function nextPrioId(items: PrioItem[]): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

/**
 * Highest priority first, within a priority in list order. The stored array
 * order is the user's order: new tasks are appended (= creation order, as
 * before), moving a task reorders the array.
 */
export function sortPrioItems(items: PrioItem[]): PrioItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.priority - a.item.priority || a.index - b.index)
    .map(({ item }) => item);
}

/**
 * Moves a task one place up (-1) or down (+1) among the tasks of the same
 * priority, as shown in the sorted list. Returns the same array if there is
 * nowhere to go.
 */
export function movePrioItem(items: PrioItem[], id: number, step: 1 | -1): PrioItem[] {
  const item = items.find((i) => i.id === id);
  if (!item) return items;
  const group = sortPrioItems(items).filter((i) => i.priority === item.priority);
  const neighbour = group[group.indexOf(item) + step];
  if (!neighbour) return items;
  return movePrioItemTo(items, id, neighbour.id);
}

/**
 * Drag and drop: puts the task where `targetId` is, shifting the tasks in
 * between by one. Only within the same priority (dropping on another
 * priority group does nothing; use the badge to change the priority).
 */
export function movePrioItemTo(items: PrioItem[], id: number, targetId: number): PrioItem[] {
  if (id === targetId) return items;
  const from = items.findIndex((i) => i.id === id);
  const to = items.findIndex((i) => i.id === targetId);
  if (from < 0 || to < 0 || items[from].priority !== items[to].priority) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Removed tasks with their old array positions, for "Rückgängig". */
export interface RemovedPrioItems {
  entries: { item: PrioItem; index: number }[];
}

/** Removes all tasks matching `predicate` and remembers where they were. */
export function removePrioItems(
  items: PrioItem[],
  predicate: (item: PrioItem) => boolean
): { items: PrioItem[]; removed: RemovedPrioItems } {
  const entries: RemovedPrioItems["entries"] = [];
  const kept: PrioItem[] = [];
  items.forEach((item, index) => (predicate(item) ? entries.push({ item, index }) : kept.push(item)));
  return { items: kept, removed: { entries } };
}

/**
 * Undo: puts removed tasks back at their old positions (clamped if the list
 * got shorter meanwhile). A task whose id was reused by a newer task gets a
 * fresh id, so ids stay unique.
 */
export function restorePrioItems(items: PrioItem[], removed: RemovedPrioItems): PrioItem[] {
  const next = [...items];
  for (const { item, index } of removed.entries) {
    const restored = next.some((i) => i.id === item.id) ? { ...item, id: nextPrioId(next) } : item;
    next.splice(Math.min(index, next.length), 0, restored);
  }
  return next;
}

/** Trims the new text; empty text keeps the old one (no accidental blank tasks). */
export function renamePrioItem(items: PrioItem[], id: number, text: string): PrioItem[] {
  const trimmed = text.trim();
  if (!trimmed) return items;
  return items.map((item) => (item.id === id ? { ...item, text: trimmed } : item));
}

/** Hoch → Mittel → Niedrig → Hoch. */
export function nextPriority(priority: Priority): Priority {
  return priority === 1 ? 3 : ((priority - 1) as Priority);
}

export function cyclePriority(items: PrioItem[], id: number): PrioItem[] {
  return items.map((item) => (item.id === id ? { ...item, priority: nextPriority(item.priority) } : item));
}

export function clearDoneItems(items: PrioItem[]): PrioItem[] {
  return removePrioItems(items, (item) => item.done).items;
}

// --- Due dates -------------------------------------------------------------

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Returns the value if it is a real calendar date as `YYYY-MM-DD` (what
 * `<input type="date">` produces), otherwise `undefined`. Rejects things like
 * `2026-02-30` instead of letting `Date` roll them over.
 */
export function parseDueDate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const m = DATE_RE.exec(value);
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return undefined;
  return value;
}

/** Today in the browser's local time zone as `YYYY-MM-DD`. */
export function localIsoDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function dayNumber(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** Whole days from `today` to `due` (negative = overdue). Both `YYYY-MM-DD`. */
export function daysUntil(due: string, today: string): number {
  return dayNumber(due) - dayNumber(today);
}

const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONTHS = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];

/** `3. Dez.`, with the year only if it differs from `today`'s year. */
export function formatDueDate(due: string, today: string): string {
  const [y, m, d] = due.split("-").map(Number);
  const sameYear = today.slice(0, 4) === due.slice(0, 4);
  return `${d}. ${MONTHS[m - 1]}${sameYear ? "" : ` ${y}`}`;
}

export type DueTone = "overdue" | "today" | "soon" | "later";

/**
 * Short German label for the due chip: `heute`, `morgen`, the weekday within
 * the next week (`Mi`), otherwise the date. Overdue dates say so.
 */
export function dueLabel(due: string, today: string): { text: string; tone: DueTone } {
  const days = daysUntil(due, today);
  if (days < 0) {
    return { text: days === -1 ? "seit gestern fällig" : `überfällig seit ${formatDueDate(due, today)}`, tone: "overdue" };
  }
  if (days === 0) return { text: "heute fällig", tone: "today" };
  if (days === 1) return { text: "morgen", tone: "soon" };
  if (days < 7) {
    const [y, m, d] = due.split("-").map(Number);
    return { text: `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${formatDueDate(due, today)}`, tone: "soon" };
  }
  return { text: formatDueDate(due, today), tone: "later" };
}

/** Sets or clears (`undefined` / empty / invalid) the due date of a task. */
export function setPrioDue(items: PrioItem[], id: number, due: string | undefined): PrioItem[] {
  const valid = parseDueDate(due);
  return items.map((item) => {
    if (item.id !== id) return item;
    const { due: _old, ...rest } = item;
    return valid ? { ...rest, due: valid } : rest;
  });
}

/** Open tasks whose due date is before `today`. */
export function countOverdue(items: PrioItem[], today: string): number {
  return items.filter((item) => !item.done && item.due !== undefined && daysUntil(item.due, today) < 0).length;
}
