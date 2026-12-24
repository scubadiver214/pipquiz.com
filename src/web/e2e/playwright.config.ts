import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const baseURL = process.env.PIPQUIZ_WEB_URL ?? "http://localhost:65117";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.ts",
  timeout: 120_000,
  workers: 1,
  outputDir: "../.next/playwright",
  expect: { timeout: 12_000 },
  use: {
    baseURL,
    channel:
      process.env.PIPQUIZ_BROWSER ??
      (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined),
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  },
});
