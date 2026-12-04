import { defineConfig } from "vitest/config";

// Unit tests only; the Playwright smoke tests in e2e/ run via `npm run e2e`.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
