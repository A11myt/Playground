/**
 * Own countdown templates ("Tee 4:00", "Eier 7:00") next to the fixed
 * quick picks. Stored separately from the running timers, so restoring or
 * merging them never touches a countdown that is running right now.
 */
import { MAX_COUNTDOWN_MS, MAX_LABEL_LENGTH, formatDuration } from "./timer";

export const TIMER_PRESETS_KEY = "timer.presets";
export const MAX_PRESETS = 12;

export interface TimerPreset {
  /** Optional name; empty shows only the duration. */
  label: string;
  /** Duration in ms (1 ms … 24 h). */
  duration: number;
}

const cleanLabel = (label: string) => label.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_LENGTH);

const sameLabel = (a: string, b: string) => cleanLabel(a).toLowerCase() === cleanLabel(b).toLowerCase();

/** Same name (case-insensitive, spaces ignored) and same duration. */
export const isSamePreset = (a: TimerPreset, b: TimerPreset) => a.duration === b.duration && sameLabel(a.label, b.label);

export function presetIndex(presets: readonly TimerPreset[], preset: TimerPreset): number {
  return presets.findIndex((p) => isSamePreset(p, preset));
}

/** "Tee · 4:00" or just "4:00". */
export function presetText(preset: TimerPreset): string {
  const time = formatDuration(preset.duration);
  return preset.label ? `${preset.label} · ${time}` : time;
}

/**
 * Adds the preset at the end, or removes it if it already exists (☆/★).
 * Returns the same array when it is full and the preset is new.
 */
export function togglePreset(presets: readonly TimerPreset[], preset: TimerPreset): TimerPreset[] {
  const index = presetIndex(presets, preset);
  if (index >= 0) return presets.filter((_, i) => i !== index);
  if (presets.length >= MAX_PRESETS || preset.duration <= 0 || preset.duration > MAX_COUNTDOWN_MS) return presets as TimerPreset[];
  return [...presets, { label: cleanLabel(preset.label), duration: preset.duration }];
}

export function removePreset(presets: readonly TimerPreset[], index: number): TimerPreset[] {
  return presets.filter((_, i) => i !== index);
}

/** Mine first, then the backup's presets that are new (up to MAX_PRESETS). */
export function mergePresets(mine: readonly TimerPreset[], theirs: readonly TimerPreset[]): { presets: TimerPreset[]; added: number } {
  const presets = [...mine];
  let added = 0;
  for (const p of theirs) {
    if (presets.length >= MAX_PRESETS) break;
    if (presetIndex(presets, p) >= 0) continue;
    presets.push(p);
    added++;
  }
  return { presets, added };
}

/** Stored JSON → presets; null if it isn't a list at all, bad entries are skipped. */
export function parseTimerPresets(raw: string | null): TimerPreset[] | null {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(data)) return null;
  const presets: TimerPreset[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const { label, duration } = item as Record<string, unknown>;
    if (typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0 || duration > MAX_COUNTDOWN_MS) continue;
    const preset = { label: typeof label === "string" ? cleanLabel(label) : "", duration };
    if (presetIndex(presets, preset) >= 0) continue;
    presets.push(preset);
    if (presets.length >= MAX_PRESETS) break;
  }
  return presets;
}
