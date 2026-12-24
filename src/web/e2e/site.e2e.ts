import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("retired design cookies and links cannot select Classic", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "pq_design", value: "classic", url: baseURL! }]);
  const response = await page.goto("/?design=classic");
  await expect(page.getByRole("heading", { name: /Build focus/ })).toBeVisible();
  expect(await response!.headerValue("set-cookie") ?? "").not.toContain("pq_design");
  await expect(page.getByRole("button", { name: "Return to classic" })).toHaveCount(0);
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByText(/cookie remembers the design/)).toHaveCount(0);
  await page.goto("/account?design=classic");
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  const missing = await page.goto("/missing-page");
  expect(missing?.status()).toBe(404);
  await page.getByRole("link", { name: "Go home" }).click();
  await expect(page).toHaveURL("/");
});

test("adult feedback contains the site and optional rating while normal messages stay unchanged", async ({ page }) => {
  const sent: string[] = [];
  await page.route("**/api/contact", route => {
    sent.push(route.request().postDataJSON().message);
    return route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Give feedback on this design" }).click();
  await expect(page.getByRole("heading", { name: "Nori design feedback" })).toBeVisible();
  await page.locator("input[name=email]").fill("review@example.test");
  const submit = page.getByRole("button", { name: "Send", exact: true });
  await submit.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("what you tried");
  await page.getByRole("combobox", { name: /Ease of use/ }).click();
  await page.getByRole("option", { name: "Easy" }).click();
  await page.locator("textarea[name=message]").fill("Finding a game was simple.");
  await submit.click();
  await expect(page.getByRole("heading", { name: "Message sent" })).toBeVisible();
  await page.getByRole("contentinfo").getByRole("link", { name: "Contact", exact: true }).click();
  await page.locator("input[name=email]").fill("review@example.test");
  await page.locator("textarea[name=message]").fill("A different question");
  await submit.click();
  await expect(page.getByRole("heading", { name: "Message sent" })).toBeVisible();
  expect(sent).toEqual([`Design feedback · Nori\nEasy\n\nFinding a game was simple.`, "A different question"]);
});
