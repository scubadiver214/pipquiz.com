import { test, expect } from "@playwright/test";

const email = process.env.PIPQUIZ_WATCH_TEST_EMAIL;
const password = process.env.PIPQUIZ_WATCH_TEST_PASSWORD;

test("signed-in family can defer one invitation and complete a private Star Watch", async ({ page, baseURL }) => {
  test.skip(!email || !password || !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
    "Requires a dedicated synthetic household on the local pilot database.");
  test.setTimeout(200_000);
  const api = page.context().request;
  const login = await api.post("/api/auth/login", { data: { email, password } });
  expect(login.ok()).toBeTruthy();
  const hydrate = () => page.waitForResponse(r => r.url().endsWith("/api/auth/me"), { timeout: 15000 });
  const hydrated = hydrate();
  await page.goto("/account");
  await hydrated;
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const suffix = Date.now().toString().slice(-5);
  const ava = "Ava" + suffix, sam = "Sam" + suffix;
  const created: string[] = [];
  try {
    for (const name of [ava, sam]) {
      await page.locator('#children input[name="displayName"]').fill(name);
      await page.locator('input[value="sprout"]').check();
      const saved = page.waitForResponse(r => r.url().endsWith("/api/children") && r.request().method() === "POST", { timeout: 10000 });
      await button("Add child").click();
      const response = await saved;
      expect(response.ok()).toBeTruthy();
      created.push((await response.json()).id);
      await expect(button("Start " + name + "’s first check-in")).toBeVisible();

      if (name === ava) await Promise.all([hydrate(), page.getByText("Do this later", { exact: true }).click()]);
    }
    await expect(page.getByText(ava, { exact: false }).first()).toBeVisible();
    await page.getByRole("checkbox", { name: /fictional profile/ }).check();
    await Promise.all([hydrate(), button("Start " + sam + "’s first check-in").click()]);
    await button("I’m ready").click();
    await button("Try it").click();
    const pad = page.locator("button[data-shape]");
    async function play(count: number) {
      await expect(pad).toBeFocused();
      for (let i = 0; i < count; i++) {
        await page.waitForSelector('button[data-shape="star"],button[data-shape="moon"]', { timeout: 3000 });
        if (await pad.getAttribute("data-shape") === "star") await page.keyboard.press("Space");
        await page.waitForFunction(() => document.querySelector('button[data-shape="blank"]') !== null, null, { timeout: 3000 });
      }
    }
    await play(6);
    await button("Start check-in").click();
    await play(40);
    await expect(page.getByText("Thanks for playing!")).toBeVisible();
    await page.getByRole("link", { name: "Play Shape Shop" }).click();
    await expect(page).toHaveURL(/\/play\/shapes/);
    await Promise.all([hydrate(), page.goto("/hub")]);
    await page.getByRole("button", { name: /Menu/i }).first().click();
    await page.getByRole("link", { name: "Focus & Growth" }).click();
    await expect(page.getByText("My starting score")).toHaveCount(0);
    await page.getByLabel(/^Parent password/i).fill(password!);
    await button("Switch to parent").click();
    await page.getByRole("link", { name: new RegExp(sam) }).first().click();
    await expect(page.getByText("20/20 (100%) stars caught").first()).toBeVisible();
    await page.getByRole("link", { name: new RegExp(ava) }).first().click();
    await expect(button("Start " + ava + "’s first check-in")).toBeVisible();
    await expect(page.getByText("My starting score")).toHaveCount(0);
  } finally {
    await api.post("/api/auth/parent", { data: { password } });
    for (const id of created) await api.delete("/api/children/" + id);
  }
});
