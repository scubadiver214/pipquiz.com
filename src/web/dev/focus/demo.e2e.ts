import { expect, test, type Page } from "@playwright/test";

import { presses } from "./fixtures";

async function open(page: Page) {
  const now = new Date("2026-09-01T12:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.goto("/");
}

async function play(page: Page, signals: boolean[]) {
  const pad = page.locator("button[data-shape]");
  await expect(pad).toBeFocused();
  for (const signal of signals) {
    await page.clock.runFor(100);
    if (signal) await page.keyboard.press("Space");
    await page.clock.runFor(2150);
  }
  await page.clock.runFor(20);
}

async function start(page: Page) {
  await click(page, "I’m ready", "Try it");
  await play(page, [true, false, false, true, true, false]);
  await click(page, "Start check-in");
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function click(page: Page, ...names: string[]) {
  for (const name of names) await button(page, name).click();
}
async function unlock(page: Page) {
  await click(page, "Switch to parent", "2", "4", "6", "8");
}

for (const mobile of [false, true]) {
  test("synthetic signup to independent check-ins on " + (mobile ? "mobile" : "desktop"), async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.host !== "127.0.0.1:5187" || url.pathname.startsWith("/api/")) errors.push(request.url());
    });
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await click(page, "Create demo parent account", "Add a child", "Save Ava");
    await expect(page.getByRole("heading", { name: "Ava’s profile is ready!" })).toBeVisible();
    await expect(button(page, "Start Ava’s first check-in")).toBeVisible();
    await click(page, "Do this later", "Add another child", "Save Sam", "Start Sam’s first check-in",
      "Preview unscored example", "Return to setup", "Allow and pass to Sam");
    await expect(page.getByText("Hi Sam! Ready to play?")).toBeVisible();
    await expect(page.getByText(/Ava|Account|View progress/)).toHaveCount(0);
    await start(page);
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await play(page, presses([8, 1, 5, 1]));
    await expect(page.getByText("Thanks for playing!")).toBeVisible();
    await expect(page.getByText(/13\/20|2\/20|starting score/i)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Play Focus Find" })).toHaveAttribute("href", "/play/focus");
    await page.getByRole("link", { name: "Play Focus Find" }).click();
    await page.getByRole("button", { name: /Hollow star/ }).click();
    await unlock(page);
    const ava = page.getByRole("article", { name: "Ava" });
    await expect(ava.getByText("Start Ava’s first check-in")).toBeVisible();
    await expect(ava.getByText("View progress")).toHaveCount(0);
    await page.reload();
    if (mobile) await click(page, "Menu");
    await page.getByRole("navigation").getByRole("link", { name: "Account" }).click();
    await expect(page.getByRole("heading", { name: "Children" })).toBeVisible();
    if (mobile) await click(page, "Menu");
    await page.getByRole("navigation").getByRole("link", { name: "Focus & Growth" }).click();
    await expect(page.getByRole("heading", { name: "Focus & Growth" })).toBeVisible();
    await click(page, "View progress");
    await expect(page.getByText("13/20 (65%) stars caught", { exact: true })).toBeVisible();
    await expect(page.getByText("2/20 (10%) moons tapped", { exact: true })).toBeVisible();
    await expect(page.getByText(/Focus Find · Demo practice/)).toBeVisible();
    await expect(page.getByText("Difference")).toHaveCount(0);
    await click(page, "View fictional example through Oct 26");
    await expect(page.getByText("Sam caught more stars and also tapped more moons.")).toBeVisible();
    await expect(page.getByText("+25 percentage points")).toBeVisible();
    await expect(page.getByText("+5 percentage points")).toBeVisible();
    await expect(page.getByText("9 completed · 1 interrupted · 0 otherwise excluded")).toBeVisible();
    await expect(page.locator("main svg line")).toHaveCount(14);
    await click(page, "Three-round comparison");
    for (const value of ["42/60 (70%)", "51/60 (85%)", "+15 percentage points", "0 percentage points"]) {
      await expect(page.getByRole("cell", { name: value, exact: true })).toBeVisible();
    }
    await expect(page.getByRole("cell", { name: "6/60 (10%)" })).toHaveCount(2);
    const gap = page.getByRole("button", { name: /Sep 28, 2026 Gap/ });
    await gap.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Sep 28, 2026 · Interrupted · excluded")).toBeVisible();
    await page.getByText("View accessible data table").click();
    const history = page.getByRole("table", { name: /Independent check-ins/ });
    await expect(history.getByRole("row")).toHaveCount(11);
    await expect(history.getByRole("row", { name: /Sep 28, 2026/ })).toContainText("Interrupted");
    await click(page, "First 45 seconds");
    await expect(page.getByText("+6.7 percentage points")).toBeVisible();
    await click(page, "Last 45 seconds");
    await expect(page.getByText("+23.3 percentage points")).toBeVisible();
    await expect(page.getByText("−3.3 percentage points")).toBeVisible();
    await page.getByLabel("Plot last 35 days only").check();
    await expect(history.getByRole("row", { name: /Sep 1, 2026/ })).toHaveCount(0);
    await expect(page.getByText("Sep 1, 2026 – Sep 7, 2026")).toBeVisible();
    await expect(page.getByText("+23.3 percentage points")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("wrong profile, unscored play, a refresh during a round and daily limits", async ({ page }) => {
  await open(page);
  await click(page, "Create demo parent account", "Add a child", "Save Sam", "Start Sam’s first check-in",
    "Allow and pass to Sam", "Wrong profile? Ask a parent", "2", "2", "2", "2");
  await expect(page.getByText("Try the demo code again.")).toBeVisible();
  await click(page, "Back to games");
  await unlock(page);
  await click(page, "Play as Sam", "Maybe later");
  await expect(page.getByText("Games for Sam")).toBeVisible();
  await unlock(page);
  await click(page, "Start Sam’s first check-in", "Allow and pass to Sam");
  await start(page);
  await page.reload();
  await unlock(page);
  await expect(page.getByText("Try again on Sep 2, 2026")).toBeVisible();
  await expect(button(page, "Start Sam’s first check-in")).toHaveCount(0);
  await click(page, "Move demo to Sep 2, 2026", "Start Sam’s first check-in", "Allow and pass to Sam");
  await start(page);
  await play(page, Array(40).fill(false));
  await unlock(page);
  await expect(page.getByText("Starting score saved · Sep 2, 2026")).toBeVisible();
});

test("practice repeats once, offers games, never consumes a day", async ({ page }) => {
  await open(page);
  await click(page, "Create demo parent account", "Add a child", "Save Sam", "Start Sam’s first check-in",
    "Allow and pass to Sam", "I’m ready", "Try it");
  await page.clock.runFor(13520);
  await expect(page.getByText("Let’s try together again!")).toBeVisible();
  await click(page, "Try it");
  await page.clock.runFor(13520);
  await expect(page.getByText("Games for Sam")).toBeVisible();
  await unlock(page);
  await expect(button(page, "Start Sam’s first check-in")).toBeVisible();
  await expect(button(page, "View progress")).toHaveCount(0);
});

test("audio and Pip options, loss of focus and unscored return from a break", async ({ page }) => {
  await open(page);
  await click(page, "Create demo parent account", "Add a child", "Save Sam", "Start Sam’s first check-in");
  await page.getByLabel("Read aloud").check();
  await page.getByLabel("Show Pip").uncheck();
  await click(page, "Allow and pass to Sam");
  await expect(page.locator("audio")).toHaveCount(1);
  await click(page, "I’m ready");
  await expect(page.locator("[data-pip-state]")).toHaveCount(0);
  await expect(button(page, "Listen again")).toBeVisible();
  await click(page, "Try it");
  await play(page, [true, false, false, true, true, false]);
  await click(page, "Start check-in");
  await expect(page.locator("audio, [data-pip-state], header, nav")).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await click(page, "Practice for fun");
  await play(page, [true, false, false, true, true, false]);
  await expect(button(page, "Start check-in")).toHaveCount(0);
  await unlock(page);
  await click(page, "View progress");
  await expect(page.getByText(/0 completed · 1 interrupted/)).toBeVisible();
  await expect(page.getByText("My starting score")).toHaveCount(0);
});

test("keyboard holds, blank taps and untrusted events cannot earn catches", async ({ page }) => {
  await open(page);
  await click(page, "Create demo parent account", "Add a child", "Save Sam", "Start Sam’s first check-in",
    "Allow and pass to Sam");
  await start(page);
  await page.keyboard.down("Space");
  await page.clock.runFor(2300);
  await page.keyboard.down("Space");
  await page.keyboard.up("Space");
  await page.locator("[data-shape]").evaluate(el => {
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, isPrimary: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }));
    if (el instanceof HTMLButtonElement) el.click();
  });
  await page.clock.runFor(1800);
  await expect(page.locator("[data-shape=blank]")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.clock.runFor(85920);
  await unlock(page);
  await click(page, "View progress");
  await expect(page.getByText("1/20 (5%) stars caught", { exact: true })).toBeVisible();
  await expect(page.getByText("0/20 (0%) moons tapped", { exact: true })).toBeVisible();
});

test.describe("touch tablet", () => {
  test.use({ hasTouch: true, viewport: { width: 820, height: 1024 } });

  test("offline tablet play uses only the first tap, ignores blank taps and restores narration", async ({ page, context }) => {
    await open(page);
    await click(page, "Create demo parent account", "Add a child", "Save Ava", "Start Ava’s first check-in");
    await page.getByLabel("Device").selectOption("Tablet");
    await page.getByLabel("Read aloud").check();
    await click(page, "Allow and pass to Ava", "I’m ready");
    const intro = await page.locator("audio").elementHandle();
    await expect.poll(() => intro.evaluate(el => (el as HTMLAudioElement).paused)).toBe(false);
    await context.setOffline(true);
    await button(page, "Try it").tap();
    expect(await intro.evaluate(el => (el as HTMLAudioElement).paused)).toBe(true);
    const pad = page.locator("button[data-shape]");
    await page.clock.runFor(100);
    await pad.tap();
    await page.clock.runFor(6750);
    await pad.tap();
    await page.clock.runFor(6670);
    await button(page, "Start check-in").tap();
    await expect(page.locator("audio, [data-pip-state]")).toHaveCount(0);
    await pad.tap();
    await pad.tap();
    await page.clock.runFor(4150);
    await expect(pad).toHaveAttribute("data-shape", "blank");
    await pad.tap();
    await page.clock.runFor(85870);
    await expect(page.getByText("Thanks for playing!")).toBeVisible();
    await expect(page.locator("audio")).toHaveCount(1);
    await unlock(page);
    await click(page, "View progress");
    await expect(page.getByText("1/20 (5%) stars caught", { exact: true })).toBeVisible();
    await expect(page.getByText("0/20 (0%) moons tapped", { exact: true })).toBeVisible();
    await expect(page.getByText(/Touch · Tablet/).first()).toBeVisible();
  });
});

for (const exit of ["Stop", "Take a break", "I had help", "Escape", "hidden", "stall"]) {
  test("no score after " + exit, async ({ page }) => {
    await open(page);
    await click(page, "Create demo parent account", "Add a child", "Save Sam", "Start Sam’s first check-in",
      "Allow and pass to Sam");
    await start(page);
    await page.keyboard.press("Space");
    if (exit === "hidden") await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      Reflect.deleteProperty(document, "hidden");
    });
    else if (exit === "Escape") await page.keyboard.press("Escape");
    else if (exit === "stall") await page.clock.fastForward(5000);
    else await click(page, exit);
    await expect(button(page, "Practice for fun")).toBeVisible();
    await page.clock.runFor(90020);
    await unlock(page);
    await expect(page.getByText("Try again on Sep 2, 2026")).toBeVisible();
    await click(page, "View progress");
    await expect(page.getByText(/0 completed ·/)).toBeVisible();
    await expect(page.getByText("My starting score")).toHaveCount(0);
  });
}
