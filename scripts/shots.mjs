// Screenshots of every tool on a phone and on desktop, for eyeballing layout.
// Usage: npm run build && npm run shots [-- <outDir>]   (default: e2e/.results/shots)
// Starts `next start` on :3102 itself, so run it against a fresh build.
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";

// Weather shows mocked Open-Meteo data for a remembered place (no network, stable picture).
const forecast = readFileSync("e2e/fixtures/open-meteo-forecast.json", "utf8");
const place = JSON.stringify({ name: "Freiburg im Breisgau", detail: "Baden-Württemberg, Deutschland", latitude: 47.9959, longitude: 7.85222 });
const favorites = JSON.stringify([
  { name: "Freiburg im Breisgau", detail: "Baden-Württemberg, Deutschland", latitude: 47.9959, longitude: 7.85222 },
  { name: "Berlin", detail: "Deutschland", latitude: 52.52437, longitude: 13.41053 },
  { name: "Hamburg", detail: "Deutschland", latitude: 53.55073, longitude: 9.99302 },
]);

const PORT = 3102;
const out = process.argv[2] ?? "e2e/.results/shots";
const hashes = ["", "#text-cutter", "#prio-list", "#radial-menu", "#calculator", "#pizza-calc", "#scroll-animation", "#colors", "#weather", "#timer"];
const contexts = {
  mobile: devices["Pixel 7"],
  "mobile-dark": { ...devices["Pixel 7"], colorScheme: "dark", storageState: undefined, dark: true },
  desktop: { viewport: { width: 1280, height: 800 } },
};

mkdirSync(out, { recursive: true });
const server = spawn("npx", ["next", "start", "--port", String(PORT)], { stdio: "ignore", detached: true });
const base = `http://localhost:${PORT}`;
try {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await chromium.launch();
  for (const [name, { dark, ...options }] of Object.entries(contexts)) {
    const ctx = await browser.newContext(options);
    if (dark) await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
    await ctx.addInitScript((p) => localStorage.setItem("weather.place", p), place);
    await ctx.addInitScript((f) => localStorage.setItem("weather.favorites", f), favorites);
    await ctx.route("https://api.open-meteo.com/**", (route) => route.fulfill({ contentType: "application/json", body: forecast }));
    const page = await ctx.newPage();
    for (const hash of hashes) {
      await page.goto(`${base}/${hash}`);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${out}/${name}-${hash.slice(1) || "overview"}.png` });
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`Screenshots in ${out}`);
} finally {
  process.kill(-server.pid);
}
