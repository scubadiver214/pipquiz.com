import { expect, test } from "@playwright/test";

// Start with a clean guest session.
test.use({ storageState: { cookies: [], origins: [] } });

test("homepage catalog supports discovery and signup", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Build focus/ })).toBeVisible();
  await page.getByRole("link", { name: "Explore games", exact: true }).click();
  await expect(page.locator("#activities")).toBeInViewport();
  await page.getByRole("button", { name: "Math", exact: true }).click();
  await expect(page.locator("[data-activity=math]")).toBeVisible();
  await expect(page.locator("[data-activity=focus]")).toHaveCount(0);
  await page.getByRole("searchbox").fill("no matching game");
  await expect(page.locator("#activities")).toContainText("No games found");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.locator("[data-activity=focus]").click();
  await expect(page).toHaveURL("/register");
  await page.reload();
  await expect(page.getByText("From sign-up to your first game")).toBeVisible();

});

test("site respects protected redirects and keyboard navigation", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL("/login");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await menu.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Games", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).not.toBeEmpty();
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL("/recover");
});

test("home and menu fit small phones, tablet, and desktop", async ({ page }) => {
  await page.goto("/");
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    if (await menu.isVisible()) await menu.click();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Get started" })).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll("html, body, header, main, nav, section, ul, footer, [role=group]")]
      .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map(el => el.id || el.tagName))).toEqual([]);
    await page.keyboard.press("Escape");
  }
});
