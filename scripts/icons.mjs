// Renders scripts/icon.svg to the PNG icons the app ships (checked in, so the
// build needs no image tooling). Re-run after changing the SVG:
//   npm run icons
// Uses the Playwright Chromium that the e2e tests need anyway.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const svg = readFileSync("scripts/icon.svg", "utf8");
const targets = [
  { file: "public/icons/icon-192.png", size: 192 },
  { file: "public/icons/icon-512.png", size: 512 },
  { file: "src/app/apple-icon.png", size: 180 }, // Next turns this into <link rel="apple-touch-icon">
];

const browser = await chromium.launch();
try {
  for (const { file, size } of targets) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<html><body style="margin:0">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`
    );
    await page.screenshot({ path: file, omitBackground: false });
    await page.close();
    console.log(file, `${size}×${size}`);
  }
} finally {
  await browser.close();
}
