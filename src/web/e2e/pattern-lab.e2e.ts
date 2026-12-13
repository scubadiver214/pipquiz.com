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
    for (const name of ["Hint", "Find tile", "Show me"]) await button(page, name).click();
  }
  await expect(page.getByRole("heading", { name: "Pattern complete!" })).toBeVisible();
}

test("catalog, pointer drop, swap, invalid drop and keyboard tutorial", async ({ page }) => {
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
  await button(page, "Replay example").click();
  await expect(tile(page, 1)).toBeVisible();
  await button(page, "Skip").click();
  await expect(page.getByRole("heading", { name: "Starter" })).toBeVisible();
});

test("guest settings, checkpoint, pause, tier unlocks and one finish per seed", async ({ page }) => {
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
  await button(page, "Try Builder").click();
  await finishWithHelp(page);
  await button(page, "Try Master").click();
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
