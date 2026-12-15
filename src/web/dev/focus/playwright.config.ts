import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const baseURL = "http://127.0.0.1:5187";
export default defineConfig({
  testDir: ".",
  testMatch: "demo.e2e.ts",
  workers: 1,
  outputDir: "../../.next/focus-playwright",
  webServer: {
    command: "pnpm demo:focus --port 5187",
    cwd: process.cwd(),
    url: baseURL,
    reuseExistingServer: false,
  },
  use: {
    baseURL, reducedMotion: "reduce",
    channel: process.env.PIPQUIZ_BROWSER ??
      (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined),
  },
});
