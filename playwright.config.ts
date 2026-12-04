import { defineConfig } from "@playwright/test";

// Browser smoke tests against the production build.
// Run `npm run tailwind && npm run build` first, then `npm run e2e`.
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  outputDir: "e2e/.results",
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
