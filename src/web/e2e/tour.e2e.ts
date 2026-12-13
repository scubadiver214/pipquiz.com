import { expect, test, type Locator, type Page } from "@playwright/test";
import tour from "../src/features/tour/chapters.json";

const button = (scope: Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });
const navigation = (page: Page) => page.getByRole("navigation", { name: "Main" });

async function openTour(page: Page) {
  const nav = navigation(page);
  const menu = button(nav, "Menu");
  if (await menu.isVisible()) await menu.press("Enter");
  await button(nav, "Watch the Tour").press("Enter");
  const dialog = page.getByRole("dialog", { name: "PipQuiz tour" });
  await expect(dialog).toBeVisible();
  const video = dialog.locator("video");
  const chapters = dialog.getByRole("list", { name: "Chapters" }).getByRole("button");
  return { dialog, video, chapters };
}

async function expectPosition(video: Locator, seconds: number) {
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => (v.seeking ? -1 : v.currentTime)))
    .toBeCloseTo(seconds, 1);
}

test("guest opens on demand, seeks all eight chapters by keyboard and returns to the header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const media: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/tour/")) media.push(request.url());
  });
  await page.goto("/");
  const trigger = button(navigation(page), "Watch the Tour");
  await expect(trigger).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
  expect(media).toEqual([]);

  const { dialog, video, chapters } = await openTour(page);
  await expect(video).toHaveJSProperty("controls", true);
  await expect(video).toHaveJSProperty("paused", true);
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.duration))
    .toBeCloseTo(tour.duration, 1);
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) =>
        Array.from(v.textTracks).find((track) => track.kind === "captions")?.cues?.length ?? 0,
      ),
    )
    .toBeGreaterThan(0);
  await expect(dialog.getByRole("link", { name: "Try Pattern Lab" }))
    .toHaveAttribute("href", "/bonus/pattern-lab");
  await expect(dialog.getByRole("link", { name: "Create a parent account" }))
    .toHaveAttribute("href", "/register");
  await expect(dialog.locator('a[href^="/account"]')).toHaveCount(0);
  await dialog.getByRole("combobox", { name: "Speed" }).selectOption("1.25");
  await expect(video).toHaveJSProperty("playbackRate", 1.25);

  // Inline captions sit outside the picture so even the smallest controls stay visible.
  const cc = button(dialog, "English captions");
  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = 2; });
  const line = dialog.getByText(/Hi! I’m Pip, the pencil/, { exact: false }).filter({ visible: true });
  await expect(line).toBeVisible();
  await cc.click();
  await expect(cc).toHaveAttribute("aria-pressed", "false");
  await expect(line).toHaveCount(0);
  await cc.click();
  await expect(line).toBeVisible();

  await expect(chapters).toHaveCount(8);
  for (const [index, chapter] of tour.chapters.entries()) {
    const jump = chapters.nth(index);
    await expect(jump).toContainText(chapter.title);
    await jump.press("Enter");
    await expect(jump).toHaveAttribute("aria-current", "true");
    await expectPosition(video, chapter.start);
    await expect(video).toHaveJSProperty("paused", true);
  }
  await button(dialog, "Previous").click();
  await expectPosition(video, tour.chapters[6].start);
  await button(dialog, "Next").click();
  await expectPosition(video, tour.chapters[7].start);
  await button(dialog, "Restart").click();
  await expectPosition(video, 0);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test("playback advances chapters, offers resume after reload and replays from the end", async ({ page }) => {
  await page.goto("/");
  const first = await openTour(page);
  await first.chapters.nth(1).click();
  await expectPosition(first.video, tour.chapters[1].start);
  await first.video.evaluate((v: HTMLVideoElement, boundary) => {
    v.muted = true;
    v.currentTime = boundary - 0.5;
  }, tour.chapters[2].start);
  await button(first.dialog, "Play").click();
  await expect(first.chapters.nth(2)).toHaveAttribute("aria-current", "true");
  const previous = await first.video.elementHandle();
  await button(first.dialog, "Close tour").click();
  await expect(first.dialog).not.toBeVisible();
  expect(await previous.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await page.reload();
  const { video, dialog, chapters } = await openTour(page);
  await expect(video).toHaveJSProperty("paused", true);
  await dialog.getByRole("button", { name: /^Resume at / }).click();
  await expect(video).toHaveJSProperty("paused", false);
  await expect(chapters.nth(2)).toHaveAttribute("aria-current", "true");
  await button(dialog, "Pause").click();
  await expect(video).toHaveJSProperty("paused", true);
  await video.evaluate((v: HTMLVideoElement) => {
    v.muted = true;
    v.currentTime = v.duration - 0.5;
  });
  await button(dialog, "Play").click();
  await button(dialog, "Replay").click();
  await expect(chapters.first()).toHaveAttribute("aria-current", "true");
  await expect(video).toHaveJSProperty("paused", false);
});

test("mobile guests can read the whole transcript with storage blocked and restore Menu focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
  });
  await page.goto("/");
  const { dialog, video, chapters } = await openTour(page);
  await chapters.nth(3).click();
  await expectPosition(video, tour.chapters[3].start);
  await dialog.locator("summary").filter({ hasText: "Transcript" }).press("Space");
  for (const chapter of tour.chapters) {
    await expect(dialog.locator("details[open]")).toContainText(chapter.transcript);
  }
  expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth && d.clientWidth <= innerWidth))
    .toBe(true);
  await button(dialog, "Close tour").click();
  await expect(button(navigation(page), "Menu")).toBeFocused();
});

test("unavailable video opens the transcript and preserves a path to play", async ({ page }) => {
  await page.route("**/tour/**/tour.mp4", (route) => route.abort());
  await page.goto("/");
  const { dialog } = await openTour(page);
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.locator("details[open]")).toContainText(tour.chapters[0].transcript);
  await dialog.getByRole("link", { name: "Try Pattern Lab" }).click();
  await expect(page).toHaveURL(/\/bonus\/pattern-lab$/);
});

test("the hosted MP4 supports seeking with partial content", async ({ request }) => {
  const response = await request.get(`/tour/${tour.version}/tour.mp4`, { headers: { Range: "bytes=0-255" } });
  expect(response.status()).toBe(206);
  expect(response.headers()["content-type"]).toContain("video/mp4");
  expect(response.headers()["content-range"]).toMatch(/^bytes 0-255\/\d+$/);
  expect(await response.body()).toHaveLength(256);
});
