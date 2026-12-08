/**
 * Search for the command palette (Strg+K): finds tools and actions by name,
 * description or keywords. Pure logic without React, so it can be tested.
 *
 * Matching is forgiving: case and umlauts do not matter ("uebersicht" finds
 * "Übersicht"), every word of the query has to match somewhere, and a word
 * may also match as a subsequence ("pzc" finds "Pizza Calc").
 */

export interface PaletteEntry {
  /** Unique id, e.g. "tool:5" or "action:theme". */
  id: string;
  title: string;
  /** Small text under the title. */
  hint?: string;
  /** Extra search words (synonyms, English names), not shown. */
  keywords?: string[];
  /** Shown as a small badge on the right ("5", "Aktion"). */
  badge?: string;
  /** Hidden while the query is empty (e.g. single tasks). */
  onlyWhenSearching?: boolean;
}

const FOLD: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** Lowercase, umlauts written out, everything else but letters/digits becomes a space. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => FOLD[c])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** True if all characters of `needle` appear in `hay` in order. */
function isSubsequence(needle: string, hay: string): boolean {
  let i = 0;
  for (let j = 0; j < hay.length && i < needle.length; j++) {
    if (hay[j] === needle[i]) i++;
  }
  return i === needle.length;
}

/** Score of one query word against one field; 0 = no match. */
function wordScore(word: string, field: string, weight: number): number {
  if (!field) return 0;
  const words = field.split(" ");
  if (words.includes(word)) return 100 * weight;
  if (words.some((w) => w.startsWith(word))) return 80 * weight;
  if (field.replace(/ /g, "").startsWith(word)) return 70 * weight; // "pizzac"
  if (field.includes(word)) return 50 * weight;
  // Initials ("pc" = Pizza Calc) and subsequences, only on the title.
  if (weight >= 3 && word.length >= 2) {
    const initials = words.map((w) => w[0]).join("");
    if (initials.startsWith(word)) return 60 * weight;
    if (isSubsequence(word, field.replace(/ /g, ""))) return 20 * weight;
  }
  return 0;
}

/**
 * Score of an entry for a normalized query, 0 if it does not match.
 * Title counts most, then keywords, then the hint.
 */
export function scoreEntry(entry: PaletteEntry, query: string): number {
  const q = normalize(query);
  if (!q) return entry.onlyWhenSearching ? 0 : 1;
  const title = normalize(entry.title);
  const keywords = normalize((entry.keywords ?? []).join(" "));
  const hint = normalize(entry.hint ?? "");
  const badge = normalize(entry.badge ?? "");

  let total = 0;
  for (const word of q.split(" ")) {
    const best = Math.max(
      wordScore(word, title, 3),
      wordScore(word, keywords, 2),
      wordScore(word, hint, 1),
      badge === word ? 250 : 0 // "5" finds tool 5
    );
    if (best === 0) return 0;
    total += best;
  }
  // The whole query at the start of the title beats scattered word matches.
  if (title.startsWith(q)) total += 100;
  return total;
}

/**
 * Entries matching the query, best first. Ties keep the given order (which
 * is the tool order, or "recently used first" once that exists).
 */
export function searchEntries<T extends PaletteEntry>(entries: T[], query: string): T[] {
  return entries
    .map((entry, index) => ({ entry, index, score: scoreEntry(entry, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((r) => r.entry);
}

/** Moves the selection by `step` and wraps around at the ends. */
export function moveSelection(index: number, step: number, count: number): number {
  if (count <= 0) return 0;
  return (((index + step) % count) + count) % count;
}

/** Opens the palette: Strg+K / ⌘K everywhere, "/" only while not typing. */
export function isPaletteShortcut(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }, typing: boolean): boolean {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") return true;
  return !typing && e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey;
}

// --- Recently used ------------------------------------------------------------

/** Ids of the last run entries, newest first. Not part of backups (just comfort). */
export const PALETTE_RECENT_KEY = "palette.recent";
export const RECENT_LIMIT = 5;

export function parseRecent(raw: string | null): string[] {
  if (raw === null) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return [...new Set(data.filter((id): id is string => typeof id === "string" && id !== "" && id.length <= 200))].slice(0, RECENT_LIMIT);
  } catch {
    return [];
  }
}

/** Puts `id` in front, without duplicates, capped at RECENT_LIMIT. */
export function rememberRecent(recent: readonly string[], id: string): string[] {
  return [id, ...recent.filter((r) => r !== id)].slice(0, RECENT_LIMIT);
}

/**
 * Recently used entries first (newest first, marked `recent`), the rest in
 * the given order. Ids that no longer exist are skipped. Because ties in
 * `searchEntries` keep this order, recent entries also win equal matches.
 */
export function withRecentFirst<T extends PaletteEntry>(entries: T[], recent: readonly string[]): (T & { recent?: boolean })[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const first = recent.flatMap((id) => {
    const entry = byId.get(id);
    return entry ? [{ ...entry, recent: true }] : [];
  });
  const used = new Set(first.map((e) => e.id));
  return [...first, ...entries.filter((e) => !used.has(e.id))];
}
