import { expect, test } from "@playwright/test";

test("families can read the public pages from the footer without signing in", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const main = page.getByRole("main");

  async function follow(label: string, path: string, heading: string) {
    await footer.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(main.getByRole("heading", { level: 1, name: heading })).toBeInViewport();
  }

  await follow("About Us", "/about", "About Us");
  await expect(main).toContainText("Jessica and Matt");
  await expect(main).toContainText("ADHD");

  await follow("Privacy", "/privacy", "Privacy notice");
  await expect(main.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");

  await follow("Contact", "/contact", "Contact");
});

test("visitors can browse dated blog posts from the footer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Blog", exact: true }).click();
  await expect(page).toHaveURL("/blog");
  const main = page.getByRole("main");
  const titles = main.getByRole("heading", { level: 2 });
  const postTitles = await titles.allTextContents();
  expect(postTitles.length).toBeGreaterThan(1);
  const dates = await main.locator("time").evaluateAll(nodes => nodes.map(node => node.getAttribute("datetime") ?? ""));
  expect(dates).toEqual([...dates].sort().reverse());
  expect(dates).toHaveLength(postTitles.length);

  async function checkWidths() {
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await main.evaluate(node => [document.documentElement, node, ...node.querySelectorAll("*")]
        .every(el => !el.clientWidth || el.scrollWidth <= el.clientWidth + 1))).toBe(true);
    }
  }
  await checkWidths();
  for (const [index, title] of postTitles.entries()) {
    await main.getByRole("link", { name: title, exact: true }).click();
    await expect(main.getByRole("heading", { name: title, level: 1 })).toBeVisible();
    await expect(main.locator("time")).toHaveAttribute("datetime", dates[index]);
    await checkWidths();
    await main.getByRole("link", { name: "All blog posts" }).click();
    await expect(page).toHaveURL("/blog");
  }
  expect((await page.request.get("/blog/missing-update")).status()).toBe(404);
});
