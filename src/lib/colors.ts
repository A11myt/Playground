// Helpers for the Colors tool. The palette in tailwind.config.ts is written as
// `rgb(var(--snow-50) / <alpha-value>)`, the variables hold "R G B" channels.

/** "rgb(var(--snow-50) / <alpha-value>)" or "var(--snow-50)" → "--snow-50" */
export function cssVarName(value: string): string | null {
  const match = /var\((--[^)\s]+)\)/.exec(value);
  return match ? match[1] : null;
}

/** "236 239 244" → "#eceff4"; also accepts hex (expands #e84). null if unreadable. */
export function toHex(value: string): string | null {
  const v = value.trim();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  const parts = v.split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return `#${nums.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

/** Turns a Tailwind palette entry into a CSS color usable in `style`. */
export function swatchColor(value: string): string {
  return value.replace("<alpha-value>", "1");
}
