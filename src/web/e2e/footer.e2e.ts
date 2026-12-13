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
