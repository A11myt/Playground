import { describe, expect, it } from "vitest";
import {
  ALL_KEYS,
  BACKUP_REMINDER_DAYS,
  DATA_AREAS,
  LAST_BACKUP_KEY,
  applyBackup,
  createBackup,
  daysSinceBackup,
  lastBackupText,
  needsBackupReminder,
  parseLastBackup,
  previewMerge,
  type StoredValues,
} from "../backup";
import { mergePrioItems, prioMatchKey, type PrioItem } from "../prioList";
import { MAX_FAVORITES, mergeFavorites, type Place } from "../weather";

function memoryStorage(initial: StoredValues = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const task = (id: number, text: string, extra: Partial<PrioItem> = {}): PrioItem => ({ id, text, priority: 2, done: false, ...extra });
const place = (name: string, latitude: number, longitude = 10): Place => ({ name, detail: "", latitude, longitude });
const now = new Date("2026-12-07T10:00:00Z");

describe("mergePrioItems", () => {
  it("matches tasks by text, ignoring case and spacing", () => {
    expect(prioMatchKey("  Kaffee   HOLEN ")).toBe("kaffee holen");
  });

  it("appends new tasks with fresh ids and keeps everything here", () => {
    const mine = [task(1, "Einkaufen"), task(5, "Steuer")];
    const theirs = [task(1, "Arzt anrufen", { priority: 3 }), task(2, "einkaufen")];
    const result = mergePrioItems(mine, theirs);
    expect(result.added).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.items).toEqual([...mine, task(6, "Arzt anrufen", { priority: 3 })]);
  });

  it("takes done and a missing due date from the other side, keeps this side's text and priority", () => {
    const mine = [task(1, "Steuer", { priority: 3 }), task(2, "Rad", { due: "2026-12-01", done: true })];
    const theirs = [task(7, "steuer", { priority: 1, done: true, due: "2026-12-24" }), task(8, "Rad", { due: "2027-01-01" })];
    const result = mergePrioItems(mine, theirs);
    expect(result.items).toEqual([task(1, "Steuer", { priority: 3, done: true, due: "2026-12-24" }), mine[1]]);
    expect(result.updated).toBe(1);
    expect(result.added).toBe(0);
  });

  it("matches each task only once, so duplicates on one side stay", () => {
    const result = mergePrioItems([task(1, "Milch")], [task(1, "Milch"), task(2, "Milch")]);
    expect(result.items.map((i) => [i.id, i.text])).toEqual([
      [1, "Milch"],
      [2, "Milch"],
    ]);
  });

  it("is a no-op when both sides are equal", () => {
    const items = [task(1, "A"), task(2, "B", { done: true })];
    expect(mergePrioItems(items, items)).toEqual({ items, added: 0, updated: 0 });
  });
});

describe("mergeFavorites", () => {
  it("keeps this device's places first and adds the others without duplicates", () => {
    const result = mergeFavorites([place("Berlin", 52.52)], [place("Berlin (GPS)", 52.521), place("Köln", 50.94)]);
    expect(result.places.map((p) => p.name)).toEqual(["Berlin", "Köln"]);
    expect(result).toMatchObject({ added: 1, skipped: 0 });
  });

  it("stops at the maximum and counts what did not fit", () => {
    const mine = Array.from({ length: MAX_FAVORITES - 1 }, (_, i) => place(`A${i}`, i));
    const result = mergeFavorites(mine, [place("X", 40), place("Y", 41), place("Z", 42)]);
    expect(result.places).toHaveLength(MAX_FAVORITES);
    expect(result).toMatchObject({ added: 1, skipped: 2 });
  });
});

describe("merging a backup", () => {
  const prio = DATA_AREAS.find((a) => a.id === "prio-list")!;
  const weather = DATA_AREAS.find((a) => a.id === "weather")!;
  const areasWithMerge = DATA_AREAS.filter((a) => a.merge).map((a) => a.id);

  it("is offered for the task list, the weather places and the timer presets only", () => {
    expect(areasWithMerge).toEqual(["prio-list", "weather", "timer"]);
  });

  it("describes the result before importing", () => {
    const backup = createBackup({ "prioList.items": JSON.stringify([task(1, "A", { done: true }), task(2, "B"), task(3, "C")]) }, now);
    const current = { "prioList.items": JSON.stringify([task(1, "a")]) };
    expect(previewMerge(prio, backup, current)?.summary).toBe("2 neue Aufgaben, 1 Aufgabe ergänzt (erledigt/fällig)");
    expect(previewMerge(prio, createBackup(current, now), current)?.summary).toBe("Nichts Neues");
    expect(previewMerge(DATA_AREAS.find((a) => a.id === "theme")!, backup, current)).toBeNull();
  });

  it("merges chosen areas and replaces the others", () => {
    const storage = memoryStorage({
      "prioList.items": JSON.stringify([task(1, "Hier")]),
      "weather.place": JSON.stringify(place("Berlin", 52.52)),
      "weather.unit": "C",
      "weather.favorites": JSON.stringify([place("Berlin", 52.52)]),
      theme: "light",
    });
    const backup = createBackup(
      {
        "prioList.items": JSON.stringify([task(1, "Dort")]),
        "weather.place": JSON.stringify(place("Köln", 50.94)),
        "weather.unit": "F",
        "weather.favorites": JSON.stringify([place("Köln", 50.94)]),
        theme: "dark",
      },
      now
    );
    const changed = applyBackup(backup, ["prio-list", "weather", "theme"], storage, ["prio-list", "weather"]);
    expect(changed).toEqual(["prioList.items", "weather.favorites", "theme"]);
    expect(JSON.parse(storage.map.get("prioList.items")!).map((i: PrioItem) => i.text)).toEqual(["Hier", "Dort"]);
    expect(JSON.parse(storage.map.get("weather.place")!).name).toBe("Berlin"); // current place stays
    expect(storage.map.get("weather.unit")).toBe("C");
    expect(JSON.parse(storage.map.get("weather.favorites")!).map((p: Place) => p.name)).toEqual(["Berlin", "Köln"]);
    expect(storage.map.get("theme")).toBe("dark"); // replaced, no merge for it
  });

  it("takes place and unit from the backup if this device has none, and never removes anything", () => {
    const storage = memoryStorage({ "prioList.items": JSON.stringify([task(1, "Bleibt")]) });
    const backup = createBackup({ "weather.place": JSON.stringify(place("Köln", 50.94)), "weather.unit": "F" }, now);
    expect(previewMerge(weather, backup, {})?.summary).toBe("Ort Köln");
    applyBackup(backup, ["prio-list", "weather"], storage, ["prio-list", "weather"]);
    expect(storage.map.get("weather.unit")).toBe("F");
    expect(JSON.parse(storage.map.get("prioList.items")!)).toHaveLength(1); // empty in backup, kept here
  });
});

describe("backup reminder", () => {
  const at = (iso: string, via: "file" | "link" = "file") => ({ at: new Date(iso).toISOString(), via });
  const today = new Date(2026, 11, 7, 9, 0);

  it("reads only valid entries", () => {
    expect(parseLastBackup(null)).toBeNull();
    expect(parseLastBackup("{broken")).toBeNull();
    expect(parseLastBackup('{"at":"nope"}')).toBeNull();
    expect(parseLastBackup('{"at":"2026-12-01T10:00:00Z","via":"x"}')).toEqual({ at: "2026-12-01T10:00:00Z", via: "file" });
  });

  it("counts calendar days and says how", () => {
    expect(lastBackupText(null, today)).toBe("Noch nie gesichert.");
    expect(lastBackupText({ at: new Date(2026, 11, 7, 1, 0).toISOString(), via: "file" }, today)).toBe("Zuletzt gesichert: heute (Datei).");
    expect(lastBackupText({ at: new Date(2026, 11, 6, 23, 30).toISOString(), via: "link" }, today)).toBe("Zuletzt gesichert: gestern (Übertragungs-Link).");
    expect(daysSinceBackup({ at: new Date(2026, 10, 7, 12).toISOString(), via: "file" }, today)).toBe(30);
    expect(daysSinceBackup(at("2027-01-01T00:00:00Z"), today)).toBe(0); // clock moved back
  });

  it("reminds only after a while, with data, and not before the first backup", () => {
    const old = { at: new Date(2026, 10, 7, 12).toISOString(), via: "file" as const };
    const recent = { at: new Date(2026, 10, 8, 12).toISOString(), via: "file" as const };
    expect(BACKUP_REMINDER_DAYS).toBe(30);
    expect(needsBackupReminder(old, today, true)).toBe(true);
    expect(needsBackupReminder(recent, today, true)).toBe(false);
    expect(needsBackupReminder(old, today, false)).toBe(false);
    expect(needsBackupReminder(null, today, true)).toBe(false);
  });

  it("is not part of a backup", () => {
    expect(ALL_KEYS).not.toContain(LAST_BACKUP_KEY);
  });
});
