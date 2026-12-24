import { expect, test, type Page } from "@playwright/test";
import { trackCelebrationAudio } from "../../e2e/hintAudio";
import catalog from "../../../api/src/PipQuiz.Api/Content/math/sprout-level-1.json";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { PlayItem } from "../../src/features/play/usePlaySession";
type FixtureItem = PlayItem<unknown> & { answer: { choiceId?: string } };

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const beat = (page: Page, name: string) => page.locator(`[data-motion="${name}"]`);
async function fits(page: Page) {
  expect(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll("html,body,main,section,aside,div,button"))
        .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map((el) => [el.className, el.scrollWidth - el.clientWidth]),
    ),
  ).toEqual([]);
}

test("one local attempt, an untimed prediction, retry, comparison and transfer", async ({ page }) => {
  test.setTimeout(55000);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/")) requests.push(r.url());
  });
  await page.goto("/");
  const original = await button(page, "A").elementHandle();
  await button(page, "A").dblclick();
  await expect(beat(page, "notice")).toBeVisible();
  await expect(page.locator("[inert] [data-game-board]")).toHaveCount(1);
  await expect(beat(page, "predict")).toBeVisible({ timeout: 16000 });
  await expect(button(page, "Mute")).toBeVisible();
  await button(page, "Yes").click();
  await expect(beat(page, "repeat")).toBeVisible();
  await expect(beat(page, "same")).toBeVisible();
  await expect(button(page, "A")).toBeFocused({ timeout: 13000 });
  expect(await original?.evaluate((el) => el === document.activeElement)).toBeTruthy();
  await button(page, "A").click();
  await button(page, "I’ll try").click();
  await button(page, "A").click();
  await expect(beat(page, "peek")).toBeVisible();
  await button(page, "B").click();
  await expect(beat(page, "B")).toBeVisible();
  await button(page, "Next pair").click();
  await button(page, "A").click();
  await expect(beat(page, "found")).toBeVisible();
  await button(page, "Show me why").click();
  await expect(beat(page, "imagine")).toBeVisible();
  expect(requests).toEqual([]);
});

test("mute, replay, pause on tab hide, skip and stale audio", async ({ page }) => {
  await page.goto("/");
  await button(page, "A").click();
  await expect(beat(page, "notice")).toBeVisible();
  await button(page, "Mute").click();
  await button(page, "Replay line").click();
  await button(page, "Replay lesson").click();
  await expect(button(page, "Sound on")).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await button(page, "Resume").click();
  await button(page, "Skip").click();
  await expect(button(page, "A")).toBeFocused();
  await button(page, "Start over").click();
  await page.getByText("Review animation").click();
  await page.getByLabel("Missing audio").check();
  await button(page, "A").click();
  await expect(page.getByText(/Sound unavailable/)).toBeVisible();
  await expect(beat(page, "imagine")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "A")).toBeFocused();
});

test("review stills fit portrait, landscape, desktop and live resize", async ({ page }, info) => {
  await page.goto("/");
  await page.getByText("Review animation").click();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1024, 768],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Peek", "Reaction", "Expanded", "Stretch", "Rotation", "Return", "Prediction"]) {
      await button(page, name).evaluate((el) => (el as HTMLButtonElement).click());
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await page.locator("section").evaluate(async (el) => {
        await Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished));
      });
      await fits(page);
      await page.screenshot({ path: info.outputPath(width + "-" + name + ".png") });
    }
  }
});
test("reduced motion uses labeled stills and a silent prediction", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByText("Review animation").click();
  await page.getByLabel("Muted").check();
  await button(page, "Prediction").click();
  await expect(page.getByText("Before")).toBeVisible();
  await expect(page.getByText("After")).toBeVisible();
  await button(page, "No").click();
  await expect(beat(page, "same")).toBeVisible();
  await button(page, "Dismiss").click();
  await button(page, "Prediction").click();
  await button(page, "Show me").click();
  await expect(beat(page, "same")).toBeVisible();
});

async function pilot(page: Page, query = "", items: FixtureItem[] = catalog.items, finalAnswer = false) {
  const calls: string[] = [];
  const [one, two = one] = items;
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()).pathname;
    if (url.endsWith("/preferences"))
      return route.fulfill({
        json: {
          enabled: true,
          educationalHints: true,
          instructionalAnimations: true,
          randomAppearances: true,
          preset: "coach",
          frequency: "normal",
          narration: query.includes("voice"),
          sound: !query.includes("pip-muted"),
          persistHistory: true,
        },
      });
    if (url.endsWith("/sessions"))
      return route.fulfill({
        headers: { "X-Play-Next-Seq": "1" },
        json: { sessionId: "session", item: one },
      });
    if (url.includes("/reports/")) return route.fulfill({ status: 204 });
    calls.push(url.split("/").pop()!);
    if (url.endsWith("/attempts")) {
      if (query.includes("slow-answer")) await new Promise((resolve) => setTimeout(resolve, 400));
      const correct = route.request().postDataJSON().response.choiceId === one.answer.choiceId;
      return route.fulfill({
        json: {
          correct, item: correct ? finalAnswer ? null : two : one,
          coaching: correct ? "Yes" : "Try again", finishedItem: correct,
          levelCleared: correct && finalAnswer, stars: 3,
        },
      });
    }
    if (url.endsWith("/hint")) {
      if (query.includes("slow-hint")) await new Promise((resolve) => setTimeout(resolve, 400));
      return route.fulfill({ json: { hint: one.hint } });
    }
    return route.fulfill({ status: 204 });
  });
  await page.goto("/pilot.html?" + query);
  return calls;
}

test("Pirate Math holds the actual board once and never spends an automatic hint", async ({ page }) => {
  const calls = await pilot(page);
  await expect(beat(page, "peek")).toBeVisible();
  const original = await button(page, "12").elementHandle();
  await page.locator('[data-choice-id="a"]').click();
  await page.locator('[data-choice-id="a"]').click();
  await expect(beat(page, "look")).toBeVisible();
  await button(page, "Replay lesson").click();
  await expect(beat(page, "fill")).toBeVisible();
  await button(page, "Skip").click();
  await expect(page.locator('[data-choice-id="a"]')).toBeFocused();
  expect(await original?.evaluate((el) => el === document.activeElement)).toBeTruthy();
  expect(await page.locator("[data-choice-id]").allTextContents()).toEqual(["↻12", "13", "14", "15"]);
  expect(calls).toEqual(["attempts", "attempts", "assistance"]);
  await button(page, "13").click();
  await expect(page.getByText(/9 \+ 7/)).toBeVisible();
  expect(calls.filter((x) => x === "attempts")).toHaveLength(3);
  await expect(beat(page, "peek")).toBeVisible();
  await button(page, "Hint me").click();
  await expect(beat(page, "look")).toBeVisible();
  await expect(page.getByRole("img", { name: /Demonstration: math/ })).toBeVisible();
  await button(page, "Skip").click();
  await expect(button(page, "16")).toBeEnabled();
});

test("manual help uses one hint, replay doesn't, switching children cancels", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const calls = await pilot(page);
  await button(page, "Hint me").dblclick();
  await expect(beat(page, "look")).toBeVisible();
  await fits(page);
  await button(page, "Replay line").click();
  await button(page, "Skip").click();
  await button(page, "Hint me").click();
  await button(page, "Switch player").click();
  await expect(beat(page, "peek")).toBeVisible();
  await expect(button(page, "12")).toBeEnabled();
  expect(calls).toEqual(["hint", "assistance"]);
});
for (const mode of ["calm", "off"])
  test("no pilot for " + mode, async ({ page }) => {
    await pilot(page, mode);
    await page.locator('[data-choice-id="a"]').click();
    await page.locator('[data-choice-id="a"]').click();
    await expect(button(page, "12")).toBeEnabled();
    await expect(page.locator("[data-motion]")).toHaveCount(0);
  });

test("a late play rejection after dismissal cannot mute a newer lesson", async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      HTMLMediaElement.prototype.play = play;
      return new Promise<void>((_, reject) => {
        window.addEventListener("reject-old-play", () => reject(new Error("old play")), { once: true });
      });
    };
  });
  await page.goto("/");
  await button(page, "A").click();
  await expect(beat(page, "notice")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Hint me").click();
  await expect(beat(page, "imagine")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("reject-old-play")));
  await expect(beat(page, "opening")).toBeVisible();
  await expect(button(page, "Mute")).toBeVisible();
  await expect(page.getByText(/Sound unavailable/)).toHaveCount(0);
});

test("large type, blocked audio and keyboard access on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error("blocked"));
  });
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 150% !important }" });
  await button(page, "A").press("Enter");
  await expect(page.getByText(/Sound unavailable/)).toBeVisible();
  await expect(beat(page, "imagine")).toBeVisible();
  await expect(beat(page, "opening")).toBeVisible();
  await fits(page);
  await button(page, "Pause").press("Enter");
  await button(page, "Resume").press("Escape");
  await expect(button(page, "A")).toBeFocused();
});

for (const [activity, age, level] of [
  ["math", "scout", 2], ["focus", "scout", 3], ["shapes", "sprout", 2],
  ["logic", "sprout", 3], ["memory", "scout", 2], ["pencil", "scout", 3],
  ["hands", "sprout", 3], ["stopgo", "scout", 1], ["story", "scout", 1],
  ["kindness", "scout", 2], ["sample", "sprout", 1],
] as const) {
  test(`${activity} launches teaching from Hint`, async ({ page }) => {
    const folder = activity === "sample" ? "_sample" : activity;
    const items = JSON.parse(readFileSync(resolve(process.cwd(), "../api/src/PipQuiz.Api/Content", folder, `${age}-level-${level}.json`), "utf8")).items as FixtureItem[];
    const calls = await pilot(page, `activity=${activity}&level=${level}`, items);
    await expect(button(page, "Ask Pip")).toHaveCount(0);
    await expect(button(page, "Help me")).toHaveCount(0);
    await expect(button(page, "Hint")).toHaveCount(0);
    await expect(button(page, "Hint me")).toHaveCount(1);
    await button(page, "Hint me").click();
    await expect(beat(page, "look")).toBeVisible();
    await expect(page.getByRole("img", { name: /^Demonstration:/ })).toBeVisible();
    await button(page, "Pause").press("Enter");
    await expect(button(page, "Resume")).toBeVisible();
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await fits(page);
    }
    await expect(page.locator("[data-motion-card=held]")).toBeVisible();
    expect(calls.filter((x) => x === "hint")).toHaveLength(1);
    expect(calls.filter((x) => x === "attempts")).toHaveLength(0);
    await button(page, "Skip").click();
    await expect(button(page, "Hint me")).toBeEnabled();
  });
}

for (const activity of ["pips", "pattern"]) {
  test(`${activity} launches teaching from a bonus hint and replay`, async ({ page }) => {
    await pilot(page, `activity=${activity}`);
    await expect(button(page, "Ask Pip")).toHaveCount(0);
    await expect(button(page, "Help me")).toHaveCount(0);
    await expect(button(page, "Hint")).toHaveCount(0);
    await expect(button(page, "Hint me")).toHaveCount(1);
    await button(page, "Hint me").click();
    await expect(beat(page, "look")).toBeVisible();
    await expect(page.getByRole("img", { name: /^Demonstration: tiles/ })).toBeVisible();
    await button(page, "Skip").click();
    await button(page, "Read hint again").first().click();
    await expect(beat(page, "look")).toBeVisible();
    await button(page, "Skip").click();
  });
}

test("Logic Lagoon hint uses the recorded voice after a delayed response even if media play is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("Blocked", "NotAllowedError"));
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      start.call(this, when, offset, duration);
      document.body.dataset.motionVoice = String(offset);
    };
  });
  const items = JSON.parse(readFileSync(resolve(process.cwd(), "../api/src/PipQuiz.Api/Content/logic/sprout-level-1.json"), "utf8")).items as FixtureItem[];
  const voice = page.waitForResponse((response) => /\/speak\/game-hints-/.test(response.url()) && response.ok());
  await pilot(page, "activity=logic&voice&slow-hint", items);
  await button(page, "Hint me").click();
  await expect(beat(page, "look")).toBeVisible();
  await voice;
  await expect(page.locator("body")).toHaveAttribute("data-motion-voice", /^\d+\.\d+$/);
  await button(page, "Mute").click();
  await expect(button(page, "Sound on")).toBeVisible();
  await button(page, "Skip").click();
  await expect(button(page, "Hint me")).toBeEnabled();
});

test("replaying a board clue animates without another hint charge or an extra launcher", async ({ page }) => {
  const items = JSON.parse(readFileSync(resolve(process.cwd(), "../api/src/PipQuiz.Api/Content/shapes/sprout-level-2.json"), "utf8")).items as FixtureItem[];
  const calls = await pilot(page, "activity=shapes&level=2", items);
  await button(page, "Hint me").click();
  await expect(beat(page, "look")).toBeVisible();
  await expect(beat(page, "look")).toContainText(items[0].hint.split(".")[0]);
  await button(page, "Skip").click();
  await button(page, "Read hint again").click();
  await expect(beat(page, "look")).toBeVisible();
  await button(page, "Skip").click();
  await expect(button(page, "Ask Pip")).toHaveCount(0);
  await button(page, "Hint me").click();
  await expect(beat(page, "look")).toBeVisible();
  await button(page, "Skip").click();
  expect(calls.filter((call) => call === "hint")).toHaveLength(1);
});


test("correct answers hold the question for a full-screen celebration before advancing", async ({ page }, info) => {
  const calls = await pilot(page);
  await button(page, "12").click();
  await expect(page.getByText("Try again", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Congratulations!" })).toHaveCount(0);
  await button(page, "13").press("Enter");
  const dialog = page.getByRole("dialog", { name: "Congratulations!" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-position", "center");
  await expect(dialog.getByRole("img", { name: /thumbs up/ })).toBeVisible();
  await expect(dialog.locator("[data-part=thumb]")).toHaveCount(2);
  await expect(dialog.locator("i")).toHaveCount(54);
  await expect(page.locator("[data-pip-point=problem]").first()).toContainText("8 + 5");
  await expect(page.getByText(/9 \+ 7/)).toHaveCount(0);
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
    const bounds = await dialog.boundingBox();
    expect(bounds).toEqual({ x: 0, y: 0, width, height: width === 320 ? 568 : 800 });
    await fits(page);
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await dialog.locator("[data-celebration-pip]").evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((animation) => animation.finished));
  });
  await page.screenshot({ path: info.outputPath("correct-celebration.png") });
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/9 \+ 7/)).toBeVisible();
  expect(calls.filter((call) => call === "attempts")).toHaveLength(2);
});

test("the final correct answer saves progress once and waits for the celebration", async ({ page }) => {
  const calls = await pilot(page, "", catalog.items, true);
  await button(page, "13").click();
  const dialog = page.getByRole("dialog", { name: "Congratulations!" });
  await expect(dialog).toBeVisible();
  await expect.poll(() => calls.filter((call) => call === "complete").length).toBe(1);
  await expect(page.getByText("Level complete!")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  expect(calls.filter((call) => call === "attempts")).toHaveLength(1);
});

test("reduced motion keeps static congratulations and the thumbs up", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pilot(page);
  await button(page, "13").click();
  const dialog = page.getByRole("dialog", { name: "Congratulations!" });
  await expect(dialog).toHaveAttribute("data-still", "true");
  await expect(dialog.getByRole("img", { name: /thumbs up/ })).toBeVisible();
  await expect(dialog.locator("i")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByText(/9 \+ 7/)).toBeVisible();
});


test("correct celebrations rotate Pip across answers and a page reload", async ({ page }, info) => {
  const calls = await pilot(page, "", [catalog.items[0]]);
  const dialog = page.getByRole("dialog", { name: "Congratulations!" });
  const pip = dialog.getByRole("img", { name: /thumbs up/ });
  const heading = dialog.getByRole("heading", { name: "Congratulations!" });
  for (const position of ["center", "left", "right", "center"]) {
    await button(page, "13").click();
    await expect(dialog).toHaveAttribute("data-position", position);
    await pip.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished));
    });
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
      const pipBounds = (await pip.boundingBox())!;
      const headingBounds = (await heading.boundingBox())!;
      const offset = pipBounds.x + pipBounds.width / 2 - headingBounds.x - headingBounds.width / 2;
      if (position === "left") expect(offset).toBeLessThan(-8);
      else if (position === "right") expect(offset).toBeGreaterThan(8);
      else expect(Math.abs(offset)).toBeLessThan(2);
      await fits(page);
      expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      if (position !== "center") await page.screenshot({ path: info.outputPath(`${position}-${width}.png`) });
    }
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(dialog).toBeHidden();
    if (position === "left") await page.reload();
  }
  expect(calls.filter((call) => call === "attempts")).toHaveLength(4);
});


test("celebration sounds rotate quietly once per confirmed correct answer", async ({ page }) => {
  await trackCelebrationAudio(page);
  await pilot(page, "slow-answer", [catalog.items[0]]);
  await button(page, "12").click();
  await expect(page.getByText("Try again", { exact: true })).toBeVisible();
  const body = page.locator("body");
  await expect(body).not.toHaveAttribute("data-celebration-sounds", /.+/);
  const dialog = page.getByRole("dialog", { name: "Congratulations!" });
  const heard: string[] = [];
  let count = 0;
  for (let index = 0; index < 5; index++) {
    await button(page, "13").press("Enter");
    await expect(dialog).toBeVisible();
    await expect(body).toHaveAttribute("data-celebration-sounds", String(++count), { timeout: 2000 });
    expect(Number(await body.getAttribute("data-celebration-peak"))).toBeLessThan(0.22);
    heard.push((await body.getAttribute("data-celebration-variant"))!);
    await dialog.getByRole("button", { name: "Continue" }).click();
    await expect(dialog).toBeHidden();
    if (index === 1) {
      await page.reload();
      count = 0;
    }
  }
  expect(new Set(heard.slice(0, 4)).size).toBe(4);
  expect(heard[4]).toBe(heard[0]);
});

for (const muted of ["child-muted", "pip-muted"]) {
  test(`celebration respects ${muted} sound settings`, async ({ page }) => {
    await trackCelebrationAudio(page);
    await pilot(page, muted);
    await button(page, "13").click();
    const dialog = page.getByRole("dialog", { name: "Congratulations!" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.locator("body")).not.toHaveAttribute("data-celebration-sounds", /.+/);
  });
}


test("the next level opens automatically after the correct-answer celebration and results", async ({ page }) => {
  const calls = await pilot(page, "", catalog.items, true);
  await page.route("**/play/math?level=2", (route) => route.fulfill({
    contentType: "text/html", body: "<h1>Next level</h1>",
  }));
  await button(page, "13").click();
  const dialog = page.getByRole("dialog", { name: "Congratulations!" });
  await expect(dialog).toBeVisible();
  await expect(page.getByText("Level complete!")).toHaveCount(0);
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  await expect(page.getByText("Level 2 starts automatically in a moment.")).toBeVisible();
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await fits(page);
  }
  await expect(page).toHaveURL(/pilot.html/);
  await expect(page).toHaveURL(/\/play\/math\?level=2$/);
  await expect(page.getByRole("heading", { name: "Next level" })).toBeVisible();
  expect(calls.filter((call) => call === "complete")).toHaveLength(1);
});

test("Focus Find uses the same automatic next level", async ({ page }) => {
  const items = JSON.parse(readFileSync(resolve(process.cwd(), "../api/src/PipQuiz.Api/Content/focus/sprout-level-1.json"), "utf8")).items as FixtureItem[];
  await pilot(page, "activity=focus", items, true);
  await page.route("**/play/focus?level=2", (route) => route.fulfill({
    contentType: "text/html", body: "<h1>Next Focus Find level</h1>",
  }));
  await page.getByRole("button", { name: /^Sun,/ }).click();
  await expect(page.getByRole("dialog", { name: "Congratulations!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  await expect(page).toHaveURL(/\/play\/focus\?level=2$/);
});

test("the final level stays on its results", async ({ page }) => {
  await pilot(page, "level=3&last-level", catalog.items, true);
  await button(page, "13").click();
  await expect(page.getByRole("dialog", { name: "Congratulations!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Play level 4" })).toHaveCount(0);
  // Observe beyond the normal automatic-advance window.
  await page.waitForTimeout(4300);
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  await expect(page).toHaveURL(/pilot.html/);
});

test("choosing replay cancels a scheduled level advance", async ({ page }) => {
  await pilot(page, "", catalog.items, true);
  await button(page, "13").click();
  await expect(page.getByRole("dialog", { name: "Congratulations!" })).toBeVisible();
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  await button(page, "Play again").click();
  await expect(button(page, "13")).toBeEnabled();
  await page.waitForTimeout(4300);
  await expect(page).toHaveURL(/pilot.html/);
  await expect(button(page, "13")).toBeEnabled();
});
