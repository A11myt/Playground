import { defineConfig, devices } from "@playwright/test";

// Browser smoke tests against the production build.
// Run `npm run tailwind && npm run build` first, then `npm run e2e`.
// Every test runs twice: once on a desktop viewport, once as a phone
// (Pixel 7: 412×839, touch, no hover). Phone-only tests live in
// e2e/mobile.spec.ts and skip themselves on desktop.
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  outputDir: "e2e/.results",
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
