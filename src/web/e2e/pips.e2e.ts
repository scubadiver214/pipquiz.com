import { expect, test, type Page } from "@playwright/test";

const route = "/bonus/pips-math-puzzle";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tiles = (page: Page) => page.getByRole("group", { name: "Number tiles" });

async function board(page: Page, size: number) {
  const numbers = tiles(page).getByRole("button", { name: /^\d+$/ });
  await expect(numbers).toHaveCount(size);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  return numbers.evaluateAll((buttons) =>
    buttons.map((b) => Number(b.getAttribute("aria-label") ?? b.textContent?.match(/\d+/)?.[0])),
  );
}

// Check the rendered puzzle independently of the generator and its solution data.
function solve(numbers: number[], multiply: boolean) {
  const results = numbers.filter((target, k) =>
    numbers.some((a, i) =>
      numbers.some((b, j) => i !== k && j !== k && i < j && (multiply ? a * b : a + b) === target),
    ),
  );
  expect(results, `Possible answers in ${numbers}`).toHaveLength(1);
  return results[0];
}

async function finish(page: Page, groups: number, size: number, multiply: boolean) {
  const collected: number[] = [];
  for (let i = 1; i <= groups; i++) {
    await expect(page.getByText(`Group ${i} of ${groups}`, { exact: true })).toBeVisible();
    const result = solve(await board(page, size), multiply);
    collected.push(result);
    await button(page, String(result)).press("Enter");
    await button(page, i === groups ? "Start finale" : "Next group").press("Enter");
  }
  await expect(page.getByText("Pip Finale", { exact: true })).toBeVisible();
  const finale = await board(page, groups);
  expect(finale).toEqual(collected);
  await button(page, String(solve(finale, multiply))).press("Space");
  await expect(page.getByText("Round complete!", { exact: true })).toBeVisible();
}

test("guest can learn, pause, reload, solve and replay at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.getByRole("link", { name: /Pips Math Puzzle/i }).click();
  await expect(page).toHaveURL(new RegExp(route + "$"));
  await expect(button(page, "Play")).toBeInViewport();
  await button(page, "Play").press("Enter");
  expect(await board(page, 4)).toEqual([2, 3, 5, 9]);
  await button(page, "9").press("Enter");
  await expect(button(page, "Start round")).not.toBeVisible();
  await button(page, "5").press("Enter");
  await button(page, "Start round").press("Enter");

  const original = await board(page, 4);
  await button(page, "Hint").click();
  await button(page, "Break").click();
  await expect(tiles(page)).not.toBeVisible();
  await page.reload();
  await button(page, "Resume").click();
  expect(await board(page, 4)).toEqual(original);
  await button(page, "Another hint").click();
  await button(page, "Show me").click();
  await expect(page.getByText(/\d+\s*\+\s*\d+\s*=\s*\d+/)).toBeVisible();
  await finish(page, 3, 4, false);
  await expect(page.getByText(/4 of 4 picks correct.*3 hints/)).toBeVisible();
  await button(page, "Play another").click();
  await expect(page.getByText("Group 1 of 3", { exact: true })).toBeVisible();
  await board(page, 4);
});

test("Brainy multiplication carries five products into the finale on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(route);
  await page.getByText("Brainy Pips", { exact: true }).click();
  await button(page, "Multiplication").click();
  await button(page, "Play").click();
  await button(page, "Skip example").click();
  await page.context().setOffline(true);
  await finish(page, 5, 6, true);
  await page.context().setOffline(false);
  await button(page, "Puzzle home").click();
  await expect(button(page, "Play")).toBeVisible();
});

test("clock, pause, solved group, device settings and clearing local progress", async ({ page }) => {
  await page.goto(route);
  await button(page, "Puzzle settings").click();
  await page.getByLabel("Larger numbers").check();
  await button(page, "Puzzle home").click();
  await page.getByText("Master Pips", { exact: true }).click();
  await button(page, "Multiplication").click();
  await page.getByLabel(/Challenge clock/).check();
  await button(page, "Play").click();
  await button(page, "Skip example").click();
  await expect(page.getByRole("timer")).toBeVisible();
  const numbers = await board(page, 8);
  const correct = solve(numbers, true);
  await button(page, String(numbers.find((n) => n !== correct))).click();
  await expect(page.getByRole("status")).toContainText("Good try");
  await button(page, String(correct)).dblclick();
  await expect(button(page, "Next group")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.reload();
  await button(page, "Resume").click();
  expect(await board(page, 8)).toEqual(numbers);
  await button(page, "Next group").click();
  await expect(page.getByText("Group 2 of 6")).toBeVisible();
  await button(page, "Puzzle home").click();
  await button(page, "Puzzle settings").click();
  await expect(page.getByLabel("Larger numbers")).toBeChecked();
  await button(page, "Puzzle home").click();
  await button(page, "My progress").click();
  await button(page, "Clear progress").click();
  await button(page, "Yes, clear").click();
  await page.reload();
  await expect(button(page, "Play")).toBeVisible();
  await expect(page.getByLabel(/Challenge clock/)).not.toBeChecked();
});

test("invalid or blocked storage leaves a playable guest round", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("pipquiz.pips.v1.guest", "{");
    Storage.prototype.setItem = () => {
      throw new Error("Storage blocked");
    };
  });
  await page.goto(route);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("save couldn’t be opened");
  await button(page, "Play").click();
  await button(page, "Skip example").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Saving is unavailable");
  await finish(page, 3, 4, false);
});
