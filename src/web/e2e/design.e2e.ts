import { expect, test } from "@playwright/test";

test.skip(["nori", "classic"].includes(process.env.PIPQUIZ_SITE_DESIGN ?? ""), "Requires a switchable site.");

// Start clean even when running the whole browser suite with the preview enabled.
test.use({ storageState: { cookies: [], origins: [] } });

test("preview is opt-in on first render, stays selected across routes and can be cleared", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-design", "nori");
  await expect(page.getByRole("heading", { name: /Practice focus, one game/ })).toBeVisible();
  const entry = await page.goto("/?design=nori");
  expect(await entry!.text()).toContain('data-design="nori"');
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
  await expect(html).toHaveAttribute("data-design", "nori");
  await page.reload();
  await expect(page.getByText("From sign-up to your first game")).toBeVisible();
  await page.goto("/about?from=review#main");
  await page.getByRole("button", { name: "Return to classic" }).click();
  await expect(page).toHaveURL("/about?from=review&design=classic#main");
  await expect(html).not.toHaveAttribute("data-design", "nori");
  await page.goto("/");
  await expect(html).not.toHaveAttribute("data-design", "nori");
});

test("preview respects protected redirects and keyboard navigation", async ({ page }) => {
  await page.goto("/account?design=nori");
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
  await expect(page.locator("html")).toHaveAttribute("data-design", "nori");
});

test("home and menu fit small phones, tablet, and desktop", async ({ page }) => {
  await page.goto("/?design=nori");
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

test("a second tab changes the design at navigation without interrupting typing", async ({ page, context }) => {
  await page.goto("/contact");
  const draft = page.locator('textarea[name="message"]');
  await draft.fill("Unsent draft");
  const other = await context.newPage();
  await other.goto("/?design=nori");
  await expect(draft).toHaveValue("Unsent draft");
  await page.getByRole("banner").getByRole("link", { name: "PipQuiz home" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-design", "nori");
  await page.getByRole("link", { name: "Give feedback on this design" }).click();
  await expect(page.getByRole("heading", { name: "Nori design feedback" })).toBeVisible();
  await expect(draft).toHaveValue("");
  await other.goto("/?design=classic");
  await page.getByRole("banner").getByRole("link", { name: "PipQuiz home" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-design", "nori");
  await expect(page.getByRole("heading", { name: /Practice focus, one game/ })).toBeVisible();
});
