/**
 * Number-key shortcuts for tools: keys 1–9 open tools 1–9, the key 0 opens
 * tool 10 (like the order on a keyboard's number row). Tools after 10 have
 * no key and are reached by sidebar, swipe or arrow keys.
 */

/** Tool number for a pressed key, or null if the key is no shortcut for these tools. */
export function toolForKey(key: string, toolCount: number): number | null {
  if (!/^[0-9]$/.test(key)) return null;
  const n = key === "0" ? 10 : Number(key);
  return n <= toolCount ? n : null;
}

/** Key label shown next to a tool ("1"…"9", "0" for tool 10), null for others. */
export function keyForTool(number: number): string | null {
  if (number >= 1 && number <= 9) return String(number);
  return number === 10 ? "0" : null;
}
