import { trackCelebrationAudio, trackHintAudio } from "./hintAudio";
import { expect, test, type Locator, type Page } from "@playwright/test";

const url = "/bonus/pattern-lab";
function button(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name, exact: typeof name === "string" });
}
const tile = (page: Page, i: number) => button(page, new RegExp("^Tile " + i + ","));
const spot = (page: Page, i: number) => button(page, new RegExp("^Spot " + i + ","));

async function finishWithHelp(page: Page) {
  const count = await page.getByRole("group", { name: "Workspace" }).getByRole("button").count();
  expect(count).toBeGreaterThanOrEqual(2);
  for (let i = 0; i < count; i++) {
    for (const name of ["Hint me", "Find tile", "Show me"]) await button(page, name).click();
  }
  await expect(page.getByRole("dialog", { name: "Congratulations!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pattern complete!" })).toBeVisible();
}

test("catalog, pointer drop, swap, invalid drop and keyboard tutorial", async ({ page }) => {
  await trackCelebrationAudio(page);
  await page.setViewportSize({ width: 1250, height: 850 });
  await page.goto("/");
  await page.getByRole("link", { name: /Pip’s Pattern Lab/ }).click();
  await expect(page).toHaveURL(new RegExp(url + "$"));
  await button(page, "Play").click();
  await tile(page, 1).dragTo(spot(page, 1));
  await expect(spot(page, 1)).toHaveAccessibleName(/Tile 1.*matches/);
  await spot(page, 1).dragTo(page.getByRole("heading", { name: "Target" }));
  await expect(spot(page, 1)).toHaveAccessibleName(/Tile 1/);
  await tile(page, 2).dragTo(spot(page, 1));
  await expect(tile(page, 1)).toBeVisible();
  await button(page, "Undo").click();
  await expect(spot(page, 1)).toHaveAccessibleName(/Tile 1/);
  await button(page, "Reset").click();
  await tile(page, 1).press("Space");
  await page.keyboard.press("Escape");
  await expect(tile(page, 1)).toHaveAttribute("aria-pressed", "false");
  await tile(page, 1).press("Enter");
  await page.keyboard.press("1");
  await tile(page, 2).press("Space");
  await page.keyboard.press("r");
  await expect(tile(page, 2)).toHaveAccessibleName(/diamond, right arrow, right arrow, diamond/);
  await page.keyboard.press("Shift+r");
  await expect(tile(page, 2)).toHaveAccessibleName(/up arrow, diamond, diamond, up arrow/);
  await page.keyboard.press("r");
  await spot(page, 2).press("Enter");
  await expect(page.getByRole("dialog", { name: "Congratulations!" })).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-celebration-sounds", "1", { timeout: 2000 });
  await button(page, "Replay example").click();
  await expect(tile(page, 1)).toBeVisible();
  await button(page, "Skip").click();
  await expect(page.getByRole("heading", { name: "Starter" })).toBeVisible();
});

test("guest settings, checkpoint, pause, tier unlocks and one finish per seed", async ({ page }) => {
  await trackHintAudio(page);
  await page.setViewportSize({ width: 320, height: 645 });
  await page.goto(url);
  await button(page, "Settings").click();
  await page.getByLabel("Calm mode").check();
  await page.getByLabel("Sound effects").check();
  await button(page, "Lab home").click();
  await page.getByLabel("Challenge clock").check();
  await button(page, "Play").click();
  await button(page, "Skip").click();
  await expect(page.getByRole("timer")).toBeVisible();
  await tile(page, 1).click();
  await button(page, "Turn right").click();
  await spot(page, 1).click();
  const label = await spot(page, 1).getAttribute("aria-label");
  await expect(spot(page, 1).locator("svg")).toHaveCSS("animation-name", "none");
  await button(page, /Pause/).click();
  await expect(spot(page, 1)).toHaveCount(0);
  await page.reload();
  await button(page, "Resume").click();
  await expect(spot(page, 1)).toHaveAttribute("aria-label", label!);
  await spot(page, 1).click();
  await button(page, "Return").click();
  await button(page, "Reset").click();
  await button(page, "Hint me").click();
  await expect(page.getByRole("status").filter({ hasText: "Look at spot" })).toBeVisible();
  const audio = page.locator("body");
  await expect(audio).toHaveAttribute("data-hints-played", "1");
  const cue = await audio.getAttribute("data-last-cue");
  await button(page, "Read hint again").click();
  await expect(audio).toHaveAttribute("data-hints-played", "2");
  expect(await audio.getAttribute("data-last-cue")).toBe(cue);
  await button(page, "Reset").click();
  await finishWithHelp(page);
  await expect(page.getByText(/First Pattern/)).toHaveCount(1);
  await page.reload();
  await button(page, "My patterns").click();
  await expect(page.getByText("1 puzzle completed")).toBeVisible();
  await button(page, "Lab home").click();
  await button(page, "Settings").click();
  await expect(page.getByLabel("Sound effects")).toBeChecked();
  await expect(page.getByLabel("Calm mode")).toBeChecked();
  await button(page, "Lab home").click();
  await button(page, /Explorer/)
    .first()
    .click();
  await button(page, "Play").click();
  await finishWithHelp(page);
  await expect(page.getByText("Builder starts automatically in a moment.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Builder" })).toBeVisible();
  await finishWithHelp(page);
  await expect(page.getByText("Master starts automatically in a moment.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Master" })).toBeVisible();
  for (const [width, height] of [
    [320, 645],
    [844, 390],
    [1280, 860],
  ]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    const slots = await page
      .locator("button[data-spot]")
      .evaluateAll((items) => items.map((b) => b.getBoundingClientRect().width));
    expect(Math.min(...slots)).toBeGreaterThanOrEqual(44);
  }
  await finishWithHelp(page);
  await expect(page.getByText(/Pattern Master/)).toBeVisible();
});

test.describe("touch", () => {
  test.use({ hasTouch: true });
  test("drag with a finger, then tap to turn and place", async ({ page }) => {
    await page.goto(url);
    await button(page, "Play").tap();
    const cdp = await page.context().newCDPSession(page);
    const center = async (item: Locator) => {
      const rect = (await item.boundingBox())!;
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    };
    const from = await center(tile(page, 1));
    const to = await center(spot(page, 1));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 6; step++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(spot(page, 1)).toHaveAccessibleName(/Tile 1.*matches/);
    await tile(page, 2).tap();
    await button(page, "Turn right").tap();
    await spot(page, 2).tap();
    await button(page, "Start puzzle").tap();
    await expect(page.getByRole("heading", { name: "Starter" })).toBeVisible();
  });
});

test("guest can play with blocked storage, and sound is opt-in", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw Error("Storage blocked");
    };
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      document.body.dataset.chime = "yes";
      return create.call(this);
    };
  });
  await page.goto(url);
  await button(page, "Play").click();
  await button(page, "Skip").click();
  await expect(page.getByText(/Saving is unavailable/)).toBeVisible();
  await finishWithHelp(page);
  await expect(page.locator("body")).not.toHaveAttribute("data-chime", "yes");
  await button(page, "Lab home").click();
  await button(page, "Settings").click();
  await page.getByLabel("Sound effects").check();
  await button(page, "Lab home").click();
  await button(page, "Play").click();
  await finishWithHelp(page);
  await expect(page.locator("body")).toHaveAttribute("data-chime", "yes");
});

test("families can open the spoken hints post and rate the current hint", async ({ page }) => {
  await page.goto("/blog");
  await page.getByRole("link", { name: "Pip reads hints aloud" }).click();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /hear a clue/);
  await page.getByRole("link", { name: "Try a spoken hint in Pattern Lab" }).click();
  await button(page, "Play").click();
  await button(page, "Skip").click();
  await button(page, "Hint me").click();
  const votes: string[] = [];
  await page.route("**/api/hint-feedback/*", async route => {
    votes.push(route.request().url());
    await route.fulfill({ status: votes.length === 1 ? 503 : 204 });
  });
  const up = button(page, "Helpful hint");
  const down = button(page, "Unhelpful hint");
  await up.click();
  await expect(page.getByText("Couldn’t save. Tap to try again.")).toBeVisible();
  await up.click();
  await expect(up).toHaveAttribute("aria-pressed", "true");
  await down.click();
  await expect(down).toHaveAttribute("aria-pressed", "true");
  expect(new Set(votes).size).toBe(1);
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.locator("main").evaluate(main => [document.documentElement, main, ...main.querySelectorAll("*")]
      .every(el => !el.clientWidth || el.scrollWidth <= el.clientWidth + 1))).toBe(true);
  }
  await button(page, "Find tile").click();
  await expect(down).toHaveAttribute("aria-pressed", "false");
});
