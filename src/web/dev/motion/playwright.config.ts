import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const baseURL = "http://127.0.0.1:5189";
export default defineConfig({
  testDir: ".",
  testMatch: "demo.e2e.ts",
  workers: 1,
  expect: { timeout: 10000 },
  outputDir: "../../.next/motion-playwright",
  webServer: {
    command: "pnpm demo:motion --port 5189",
    cwd: process.cwd(),
    url: baseURL,
    reuseExistingServer: false,
  },
  use: {
    baseURL,
    reducedMotion: "no-preference",
    channel:
      process.env.PIPQUIZ_BROWSER ?? (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined),
  },
});
