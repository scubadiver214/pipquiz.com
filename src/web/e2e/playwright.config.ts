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
    ...(!["classic", "nori"].includes(process.env.PIPQUIZ_SITE_DESIGN ?? "") && process.env.PIPQUIZ_DESIGN === "classic" && {
      storageState: {
        origins: [],
        cookies: [{
          name: "pq_design", value: "classic", domain: new URL(baseURL).hostname, path: "/",
          httpOnly: false, sameSite: "Lax" as const, expires: -1, secure: baseURL.startsWith("https:"),
        }],
      },
    }),
    channel:
      process.env.PIPQUIZ_BROWSER ??
      (existsSync("/Applications/Google Chrome.app") ? "chrome" : undefined),
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  },
});
