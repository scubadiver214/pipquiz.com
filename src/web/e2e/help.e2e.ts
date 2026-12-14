import { expect, test } from "@playwright/test";

test("Help follows a guest across pages and reloads without saving searches", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const help = page.getByRole("button", { name: "Help", exact: true });
  const chat = page.getByRole("dialog", { name: "PipQuiz Help" });
  const input = chat.getByRole("textbox", { name: "Search Help" });
  const storage = () => page.evaluate(() => sessionStorage.getItem("pipquiz.help.v1"));
  await page.goto("/");
  await help.press("Enter");
  await expect(input).toBeFocused();
  await chat.getByRole("button", { name: "Where are the games?" }).click();
  await chat.getByRole("link", { name: "Bonus games" }).click();
  await expect(page.locator("#bonus-games")).toBeInViewport();
  await expect(chat).toHaveCount(0);
  await help.click();
  await expect(chat.getByRole("log")).toContainText("Try a bonus puzzle");

  const sent: string[] = [];
  page.on("request", (req) => sent.push(req.url() + req.postData()));
  await input.fill("Where is Pattern Lab? private-marker");
  await input.press("Enter");
  await expect(chat.getByRole("link", { name: "Pattern Lab" })).toBeInViewport();
  expect(await storage()).not.toContain("private-marker");
  expect(sent.join(" ")).not.toContain("private-marker");
  await page.reload();
  await expect(chat.getByRole("log")).toContainText("Turn the tiles");
  await expect(chat.getByRole("log")).not.toContainText("private-marker");
  await input.press("Escape");
  await expect(help).toBeFocused();
  await help.click();
  await chat.getByRole("link", { name: "Pattern Lab" }).click();
  await expect(page).toHaveURL("/bonus/pattern-lab");
  await expect(chat).toHaveCount(0);
  await help.click();
  await expect(chat.getByRole("log")).toContainText("Turn the tiles");
  await input.fill("forgot my password");
  await input.press("Enter");
  await chat.getByRole("link", { name: "Reset password" }).click();
  await expect(page).toHaveURL("/recover");
  await help.click();
  await expect(chat.getByRole("log")).toContainText("reset link");
  await chat.getByRole("button", { name: "Clear chat" }).click();
  await chat.getByRole("button", { name: "Minimize Help" }).click();
  await expect.poll(storage).toBeNull();
  await page.reload();
  await help.click();
  await expect(chat.getByRole("log")).not.toContainText("reset link");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("Help works when browser storage is blocked", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new Error("Blocked");
      },
    });
  });
  await page.goto("/about");
  await page.getByRole("button", { name: "Help", exact: true }).click();
  const chat = page.getByRole("dialog", { name: "PipQuiz Help" });
  await chat.getByRole("textbox").fill("xyz");
  await chat.getByRole("button", { name: "Send question" }).click();
  await expect(chat.getByRole("log")).toContainText("couldn’t find a match");
  await expect(chat.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
});

test.describe("Help with touch input", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("suggested questions work without opening a keyboard or covering a puzzle", async ({ page }) => {
    await page.goto("/bonus/pattern-lab");
    const help = page.getByRole("button", { name: "Help", exact: true });
    const chat = page.getByRole("dialog", { name: "PipQuiz Help" });
    await help.tap();
    await expect(chat.getByRole("region")).toBeFocused();
    await chat.getByRole("button", { name: "Can I play without an account?" }).tap();
    await expect(chat.getByRole("link", { name: "Pips Math Puzzle" })).toBeInViewport();
    await expect(chat.getByRole("textbox")).not.toBeFocused();
    await chat.getByRole("button", { name: "Minimize Help" }).tap();
    await page.getByRole("button", { name: "Play", exact: true }).tap();
    await expect(page.locator("[data-bonus-board]")).toBeVisible();
    await expect(help).toHaveCSS("position", "fixed");
    const box = (await help.boundingBox())!;
    expect(box.x + box.width).toBeGreaterThan(370);
    expect(box.y + box.height).toBeGreaterThan(824);
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
    expect(await help.boundingBox()).toEqual(box);
    await help.tap();
    await expect(chat).toBeInViewport();
  });
});
