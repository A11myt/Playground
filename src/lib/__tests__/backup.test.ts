import { describe, expect, it } from "vitest";
import {
  ALL_KEYS,
  DATA_AREAS,
  applyBackup,
  backupFileName,
  createBackup,
  formatSize,
  parseBackup,
  readStoredValues,
  resetArea,
  serializeBackup,
  storedSize,
  type StoredValues,
} from "../backup";

/** Minimal in-memory Storage. */
function memoryStorage(initial: StoredValues = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const area = (id: string) => DATA_AREAS.find((a) => a.id === id)!;

const SAMPLE: StoredValues = {
  "prioList.items": JSON.stringify([
    { id: 1, text: "A", priority: 3, done: false },
    { id: 2, text: "B", priority: 1, done: true, due: "2026-12-10" },
  ]),
  "calculator.history": JSON.stringify([{ a: "1", operator: "+", b: "2", result: "3" }]),
  "weather.place": JSON.stringify({ name: "Berlin", detail: "DE", latitude: 52.52, longitude: 13.4 }),
  "weather.unit": "F",
  "weather.favorites": "[]",
  theme: "dark",
  "unrelated.key": "x",
};

describe("data areas", () => {
  it("every key belongs to exactly one area", () => {
    expect(new Set(ALL_KEYS).size).toBe(ALL_KEYS.length);
  });

  it("reads only known keys", () => {
    const values = readStoredValues(memoryStorage(SAMPLE));
    expect(values["unrelated.key"]).toBeUndefined();
    expect(values.theme).toBe("dark");
  });

  it("summarizes each area in German", () => {
    expect(area("prio-list").summarize(SAMPLE)).toBe("2 Aufgaben, 1 erledigt");
    expect(area("calculator").summarize(SAMPLE)).toBe("Verlauf: 1 Rechnung");
    expect(area("weather").summarize(SAMPLE)).toBe("Berlin, °F");
    expect(area("theme").summarize(SAMPLE)).toBe("Dunkel (fest gewählt)");
    expect(area("theme").summarize({})).toBe("Folgt dem System");
    expect(area("pizza-calc").summarize({})).toBe("Keine Eingaben");
    expect(area("timer").summarize({})).toBe("Countdown 5:00");
    expect(area("timer").summarize({ "timer.presets": JSON.stringify([{ label: "Tee", duration: 240_000 }]) })).toBe(
      "Countdown 5:00, 1 Vorlage",
    );
  });

  it("timer: merging adds new presets and keeps the running timers", () => {
    const tee = { label: "Tee", duration: 240_000 };
    const eggs = { label: "Eier", duration: 420_000 };
    const merged = area("timer").merge!(
      { "timer.state": "{}", "timer.presets": JSON.stringify([tee]) },
      { "timer.state": '{"mode":"stopwatch"}', "timer.presets": JSON.stringify([eggs, tee]) },
    );
    expect(merged.summary).toBe("1 neue Vorlage");
    expect(merged.values).toEqual({ "timer.presets": JSON.stringify([tee, eggs]) });
    expect(area("timer").merge!({}, { "timer.state": "{}" }).summary).toBe("Nichts Neues");
    expect(area("timer").isValid("timer.presets", "[]")).toBe(true);
    expect(area("timer").isValid("timer.presets", "{}")).toBe(false);
  });

  it("reset removes only the keys of that area", () => {
    const storage = memoryStorage(SAMPLE);
    resetArea(area("weather"), storage);
    expect(storage.map.has("weather.place")).toBe(false);
    expect(storage.map.has("weather.unit")).toBe(false);
    expect(storage.map.has("prioList.items")).toBe(true);
  });

  it("formats sizes", () => {
    expect(storedSize({ ab: "cd" })).toBe(8);
    expect(formatSize(500)).toBe("500 B");
    expect(formatSize(2048)).toBe("2,0 KB");
  });
});

describe("backup file", () => {
  const now = new Date(2026, 11, 7, 10, 30);

  it("round-trips through JSON and drops unknown keys", () => {
    const backup = createBackup(SAMPLE, now);
    expect(backup.data["unrelated.key"]).toBeUndefined();
    const parsed = parseBackup(serializeBackup(backup));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.data).toEqual(backup.data);
    expect(parsed.backup.createdAt).toBe(now.toISOString());
  });

  it("names the file after the local date", () => {
    expect(backupFileName(now)).toBe("playground-backup-2026-12-07.json");
  });

  it("rejects foreign or broken files", () => {
    expect(parseBackup("nope")).toEqual({ ok: false, error: "Keine gültige JSON-Datei." });
    expect(parseBackup('{"foo":1}').ok).toBe(false);
    expect(parseBackup('{"app":"playground","version":99,"data":{}}')).toMatchObject({ ok: false, error: expect.stringContaining("neueren") });
    expect(parseBackup('{"app":"playground","version":1}').ok).toBe(false);
  });

  it("skips values the tool cannot read and reports them", () => {
    const parsed = parseBackup(
      JSON.stringify({ app: "playground", version: 1, createdAt: "x", data: { "prioList.items": "{broken", "weather.unit": "K", theme: "light" } })
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.createdAt).toBe("");
    expect(parsed.backup.data).toEqual({ theme: "light" });
    const prio = parsed.areas.find((a) => a.area.id === "prio-list")!;
    expect(prio.invalidKeys).toEqual(["prioList.items"]);
    expect(parsed.areas.find((a) => a.area.id === "weather")!.invalidKeys).toEqual(["weather.unit"]);
  });

  it("applies only chosen areas and replaces them completely", () => {
    const storage = memoryStorage({ "weather.unit": "C", "weather.favorites": "[1]", "prioList.items": "[]" });
    const backup = createBackup({ "weather.unit": "F", "prioList.items": SAMPLE["prioList.items"] }, now);
    const changed = applyBackup(backup, ["weather"], storage);
    expect(changed).toEqual(["weather.place", "weather.favorites", "weather.unit"]);
    expect(storage.map.get("weather.unit")).toBe("F");
    expect(storage.map.has("weather.favorites")).toBe(false); // empty in the backup -> empty here
    expect(storage.map.get("prioList.items")).toBe("[]"); // not chosen
  });
});
