import { describe, expect, it } from "vitest";
import { parseBackup } from "../backup";
import { decodeTransfer, encodeTransfer, transferFromHash, transferLink } from "../transfer";

const VALUES = {
  "prioList.items": JSON.stringify([{ id: 1, text: "Äpfel kaufen 🍎", priority: 3, done: false }]),
  "weather.unit": "F",
  "unknown.key": "bleibt draußen",
};

describe("transfer link", () => {
  it("round-trips a backup through the compressed payload", async () => {
    const payload = await encodeTransfer(VALUES, new Date("2026-12-07T10:00:00Z"));
    expect(payload).toMatch(/^z\.[A-Za-z0-9_-]+$/);
    const decoded = await decodeTransfer(payload);
    expect(decoded.ok).toBe(true);
    const parsed = parseBackup(decoded.ok ? decoded.text : "");
    expect(parsed.ok && parsed.backup.data).toEqual({ "prioList.items": VALUES["prioList.items"], "weather.unit": "F" });
    expect(parsed.ok && parsed.backup.createdAt).toBe("2026-12-07T10:00:00.000Z");
  });

  it("compresses repetitive data well", async () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ id: i, text: `Aufgabe Nummer ${i}`, priority: 2, done: false }));
    const json = JSON.stringify({ "prioList.items": JSON.stringify(items) });
    const payload = await encodeTransfer({ "prioList.items": JSON.stringify(items) }, new Date());
    expect(payload.length).toBeLessThan(json.length / 2);
  });

  it("reads the uncompressed fallback and rejects broken links", async () => {
    const plain = "j." + Buffer.from('{"app":"playground"}').toString("base64url");
    expect(await decodeTransfer(plain)).toEqual({ ok: true, text: '{"app":"playground"}' });
    expect((await decodeTransfer("z.AAAA")).ok).toBe(false);
    expect((await decodeTransfer("x.abc")).ok).toBe(false);
    expect((await decodeTransfer("z.%%%")).ok).toBe(false);
  });

  it("finds the payload in the hash and builds links", () => {
    expect(transferFromHash("#daten=z.abc")).toBe("z.abc");
    expect(transferFromHash("#prio-list")).toBeNull();
    expect(transferFromHash("")).toBeNull();
    expect(transferLink("http://box:4100/#prio-list", "z.abc")).toBe("http://box:4100/#daten=z.abc");
  });
});
