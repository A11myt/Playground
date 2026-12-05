// Screenshots of every tool on a phone and on desktop, for eyeballing layout.
// Usage: npm run build && npm run shots [-- <outDir>]   (default: e2e/.results/shots)
// Starts `next start` on :3102 itself, so run it against a fresh build.
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const PORT = 3102;
const out = process.argv[2] ?? "e2e/.results/shots";
const hashes = ["", "#text-cutter", "#prio-list", "#radial-menu", "#calculator", "#pizza-calc", "#scroll-animation", "#colors"];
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
