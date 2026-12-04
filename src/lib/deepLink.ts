/** URL-hash helpers so a tool can be linked directly, e.g. `/#calculator` or `/#5`. */

const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** "Pizza Calc" → "pizza-calc", "Übersicht" → "uebersicht" */
export function toolSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => UMLAUTS[c])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Resolves a location hash to a tool number. Accepts the slug of the tool
 * name or its number. Returns null for an empty or unknown hash.
 */
export function toolFromHash(hash: string, tools: { number: number; name: string }[]): number | null {
  let key = hash.replace(/^#/, "");
  try {
    key = decodeURIComponent(key);
  } catch {
    // keep the raw value for malformed escapes
  }
  key = key.trim().toLowerCase();
  if (!key) return null;

  if (/^\d+$/.test(key)) {
    const n = Number(key);
    return tools.some((t) => t.number === n) ? n : null;
  }
  const slug = toolSlug(key);
  return tools.find((t) => toolSlug(t.name) === slug)?.number ?? null;
}

/** Hash for a tool; the first page (overview) gets none so `/` stays clean. */
export function hashForTool(number: number, tools: { number: number; name: string }[]): string {
  const tool = tools.find((t) => t.number === number);
  if (!tool || number === tools[0]?.number) return "";
  return `#${toolSlug(tool.name)}`;
}
