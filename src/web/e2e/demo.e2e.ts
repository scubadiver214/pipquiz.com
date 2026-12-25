import { trackCelebrationAudio, trackHintAudio } from "./hintAudio";
import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";
import { setTimeout as delay } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { starter } from "../src/features/avatar/PencilKid";

const mail = process.env.PIPQUIZ_MAIL_URL ?? "http://localhost:65118";
const test = base.extend<{ family: { alex: string; sam: string; email: string; password: string; parent: APIRequestContext } }>({
  family: async ({ page, request }, runDemo) => {
    const api = page.request,
      password = randomUUID(),
      email = "demo-" + randomUUID() + "@example.test";
    await page.goto("/register");
    await page.locator('input[name="displayName"]').fill("Demo parent");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="parentConfirmed"]').check();
    // A fourth household can cross the API's shared ten-write window.
    async function authWrite(path: string, action: () => Promise<void>) {
      const send = async () => {
        const response = page.waitForResponse((res) => res.url().endsWith("/api/auth/" + path));
        await action();
        return response;
      };
      const result = await send();
      if (result.status() !== 429) return result;
      await delay((Number(result.headers()["retry-after"]) || 60) * 1000 + 1000);
      return send();
    }
    const registered = await authWrite("register", () =>
      page.locator('input[name="password"]').press("Enter"),
    );
    expect(registered.ok()).toBeTruthy();
    try {
      await page.waitForURL("**/account");
      let token = "";
      await expect
        .poll(async () => {
          const inbox = await request.get(mail + "/api/v1/search", { params: { query: "to:" + email } });
          const message = (await inbox.json()).messages?.[0];
          if (!message) return false;
          const body = await (await request.get(mail + "/api/v1/message/" + message.ID)).json();
          token = body.Text.match(/\/verify\?token=([\w-]+)/)?.[1] ?? "";
          return Boolean(token);
        })
        .toBeTruthy();
      await page.goto("/verify?token=" + token);
      const verified = await authWrite("verify", () =>
        page.getByRole("button", { name: "Confirm my email" }).click(),
      );
      expect(verified.ok()).toBeTruthy();
      await expect(page.getByText("Your email is confirmed.")).toBeVisible();
      async function add(displayName: string, ageBand: string) {
        const res = await api.post("/api/children", { data: { displayName, ageBand } });
        expect(res.ok(), await res.text()).toBeTruthy();
        return (await res.json()).id;
      }
      const alex = await add("Alex", "sprout"),
        sam = await add("Sam", "scout");
      expect((await api.post("/api/children/" + alex + "/select", { data: {} })).ok()).toBeTruthy();
      // Independent parent browser for history and settings checks during a child's game.
      const login = () => request.post("/api/auth/login", { data: { email, password } });
      let signedIn = await login();
      if (signedIn.status() === 429) {
        await delay((Number(signedIn.headers()["retry-after"]) || 60) * 1000 + 1000);
        signedIn = await login();
      }
      expect(signedIn.ok()).toBeTruthy();
      await runDemo({ alex, sam, password, email, parent: request });
    } finally {
      // Local manual account checks may have used the shared one-minute auth quota.
      const remove = () => request.delete("/api/account", { data: { password } });
      let cleanup = await remove();
      if (cleanup.status() === 429) {
        await delay(61_000);
        cleanup = await remove();
      }
      expect(cleanup.status()).toBe(204);
    }
  },
});

async function unlock(page: Page, password: string) {
  await page.getByLabel(/^Parent password/i).fill(password);
  await page.getByRole("button", { name: "Switch to parent" }).click();
  await expect(page.getByRole("heading", { name: "Switch to parent" })).toHaveCount(0);
}

test("a remembered browser switches players freely and unlocks parent pages once", async ({ page, family, browser }) => {
  const session = (await page.context().cookies()).find((cookie) => cookie.name === "pq_session")!;
  expect(session.httpOnly).toBeTruthy();
  expect(session.expires - Date.now() / 1000).toBeGreaterThan(14 * 86400 - 120);
  const reopened = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    const tab = await reopened.newPage();
    await tab.goto("/login");
    await expect(tab.getByRole("heading", { name: /Today for Alex/ })).toBeVisible();
    await tab.getByRole("link", { name: "Switch player" }).click();
    await tab.getByRole("button", { name: "Play as Sam" }).click();
    await expect(tab.getByRole("heading", { name: /Today for Sam/ })).toBeVisible();
    await tab.getByRole("banner").getByRole("link", { name: "Account", exact: true }).click();
    await expect(tab.getByText(family.email)).toHaveCount(0);
    await tab.getByLabel(/^Parent password/i).fill("wrong-password");
    await tab.getByRole("button", { name: "Switch to parent" }).click();
    await expect(tab.getByRole("main").getByRole("alert")).toContainText("Check your parent password");
    expect((await tab.request.get("/api/reports/summary")).status()).toBe(403);
    await unlock(tab, family.password);
    await expect(tab.getByText(family.email)).toBeVisible();
    await tab.goto("/login");
    await expect(tab.getByText(family.email)).toBeVisible();
    await expect(tab.locator('input[autocomplete="current-password"]')).toHaveCount(0);
    const reports = await reopened.newPage();
    await reports.goto("/account/reports");
    await expect(reports.getByLabel("Email me weekly progress reports")).toBeVisible();
    await tab.getByRole("main").getByRole("link", { name: "Choose a player", exact: true }).first().click();
    await tab.getByRole("button", { name: "Play as Alex" }).click();
    await expect(tab.getByRole("heading", { name: /Today for Alex/ })).toBeVisible();
    await expect(reports.getByLabel(/^Parent password/i)).toBeVisible();
    await tab.goBack();
    await expect(tab.getByRole("heading", { name: "Who’s playing today?" })).toBeVisible();
    await tab.getByRole("banner").getByRole("link", { name: "Account", exact: true }).click();
    await expect(tab.getByLabel(/^Parent password/i)).toBeVisible();
    await expect(tab.getByText(family.email)).toHaveCount(0);
    // Wait for the unlocked account to hydrate before exercising its client action.
    const accountReady = tab.waitForResponse(response =>
      response.url().endsWith("/api/children") && response.request().method() === "GET" && response.ok());
    await unlock(tab, family.password);
    await accountReady;
    await tab.getByRole("button", { name: "Log out" }).click();
    await expect(tab.getByRole("heading", { name: "Log in" })).toBeVisible();
    expect((await tab.request.get("/api/auth/me")).status()).toBe(401);
  } finally {
    await reopened.close();
  }
});

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  const horizontalScrollers = await page.locator("main *").evaluateAll(nodes => nodes
    .filter(node => ["auto", "scroll"].includes(getComputedStyle(node).overflowX) && node.scrollWidth > node.clientWidth + 1)
    .map(node => node.getAttribute("aria-label") || node.tagName));
  expect(horizontalScrollers).toEqual([]);
  for (const control of await page
    .locator("main button:visible, main input:visible, main a:visible, main select:visible")
    .all()) {
    await expect(control).toHaveAccessibleName(/.+/);
  }
}

test("family demo, separate progress, private scoreboard and avatar gate", async ({ page, family }) => {
  const coach = page.getByRole("complementary", { name: "Pip’s help" });
  await page.goto("/hub");
  await expect(page.getByRole("heading", { name: /Today for Alex/ })).toBeVisible();
  const lab = page.getByRole("link", { name: /Pip’s Pattern Lab/ });
  await lab.click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ask Pip", exact: true })).toHaveCount(0);
  const spots = page.getByRole("group", { name: "Workspace" }).getByRole("button");
  const count = await spots.count();
  const saved = async () => (await page.request.get("/api/pattern-lab/" + family.alex)).json();
  await expect.poll(async () => (await saved()).save.active?.seed).toBeGreaterThan(0);
  // Hold back the last few writes, then refresh before the profile server has seen them.
  const checkpointUrl = "**/api/pattern-lab/" + family.alex;
  await page.route(checkpointUrl, (route) =>
    route.request().method() === "PUT" ? route.abort() : route.continue(),
  );
  await page.getByRole("button", { name: /^Tile 1,/ }).click();
  await page.getByRole("button", { name: "Turn right" }).click();
  await spots.first().click();
  await expect(page.getByText(/Progress hasn’t saved/)).toBeVisible();
  await page.unroute(checkpointUrl);
  await page.reload();
  await expect
    .poll(async () => (await saved()).save.active?.board[0], { timeout: 4000 })
    .toEqual({ slot: 0, turns: 1 });
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(spots.first()).toHaveAccessibleName(/Tile 1/);
  await page.getByRole("button", { name: "Reset" }).click();
  for (let i = 0; i < count; i++) {
    for (const name of ["Hint me", "Find tile", "Show me"]) {
      await page.getByRole("button", { name, exact: true }).click();
      if (await page.locator("[data-motion][data-active=true]").count()) {
        await page.getByRole("button", { name: "Skip", exact: true }).click();
      }
    }
  }
  await expect.poll(async () => (await saved()).wins.length).toBe(1);
  await page.getByRole("link", { name: "Back to hub" }).click();
  await expect(page.getByText("First Pattern", { exact: true })).toHaveCount(1);
  // Math bonus play is private to this browser and selected child. Leave Alex mid-round.
  const bonus = page.getByRole("link", { name: /Pips Math Puzzle/ });
  await bonus.click();
  await expect(page.getByRole("button", { name: /Little Pips/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Skip example" }).click();
  await expect(page.getByRole("button", { name: "Ask Pip", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Hint me", exact: true }).click();
  await expect(page.locator('section[inert]')).toHaveCount(1);
  await expect(coach.getByRole("img", { name: /^Demonstration: tiles/ })).toBeVisible();
  await fits(page);
  await coach.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.locator('section[inert]')).toHaveCount(0);
  await expect(coach).toHaveCount(0);
  await page.getByRole("button", { name: "Read hint again" }).click();
  await expect(coach.getByRole("img", { name: /^Demonstration: tiles/ })).toBeVisible();
  await coach.getByRole("button", { name: "Skip", exact: true }).click();
  const activity = await family.parent.get("/api/pip/children/" + family.alex + "/conversations");
  expect((await activity.json()).assistance).toEqual([]);
  await expect(page.getByRole("button", { name: /Sound (on|off)/ })).toBeVisible();
  await page.getByRole("button", { name: "Break" }).click();
  await page.getByRole("link", { name: "Back to hub" }).click();
  await page.getByRole("link", { name: /Focus Find.*0 stars/ }).click();
  await page.getByRole("link", { name: /Odd one out/ }).click();
  for (const name of ["Sun", "Fish", "Leaf"]) {
    await page.getByRole("button", { name: new RegExp("^" + name + ",") }).click();
  }
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  await page.getByRole("link", { name: "Back to hub" }).click();
  await page.waitForURL("**/hub");
  await page.reload();
  await expect(page.getByRole("link", { name: /Focus Find.*3 stars/ })).toBeVisible();
  await page.goto("/avatar");
  const face = page.getByRole("button", { name: "Wink", exact: true });
  const preview = page.getByRole("img", { name: "Pencil avatar" }).first();
  const smile = await preview.innerHTML();
  await face.click();
  await expect.poll(() => preview.innerHTML()).not.toBe(smile);
  await page.getByRole("button", { name: "captain hat" }).click();
  const save = page.getByRole("button", { name: "Save avatar" });
  await expect(page.locator("[data-pose]")).toBeVisible();
  await save.scrollIntoViewIfNeeded();
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const obstacle = document.querySelector("[data-pip-avoid]")!.getBoundingClientRect();
        const pip = document.querySelector("[data-pose]")!.getBoundingClientRect();
        return (
          pip.bottom <= obstacle.top ||
          pip.top >= obstacle.bottom ||
          pip.right <= obstacle.left ||
          pip.left >= obstacle.right
        );
      }),
    )
    .toBeTruthy();
  await save.click();
  await expect(page.getByText("Your avatar is saved.")).toBeVisible();
  await page.reload();
  await expect(face).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "captain hat" })).toHaveAttribute("aria-pressed", "true");
  expect(
    (await page.request.post("/api/children/" + family.sam + "/select", { data: {} })).ok(),
  ).toBeTruthy();
  await page.goto("/hub");
  await expect(page.getByRole("link", { name: /Focus Find.*0 stars/ })).toBeVisible();
  await expect(page.getByText("First Pattern", { exact: true })).toHaveCount(0);
  await lab.click();
  await expect(page.getByRole("button", { name: /^Explorer/ })).toBeDisabled();
  await page.getByRole("link", { name: "Back to hub" }).click();
  await bonus.click();
  await expect(page.getByRole("button", { name: /Brainy Pips/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resume" })).toHaveCount(0);
  await page.goto("/play/kindness?level=1");
  await page.getByRole("button", { name: /I’ll give you space/ }).click();
  await expect(page.getByText("That was a kind way to say it.")).toBeVisible();
  await page.goto("/scoreboard");
  for (const name of ["Alex", "Sam"]) await expect(page.getByRole("heading", { name })).toBeVisible();
  const toggle = page.getByLabel("Show everyone’s stars");
  await expect(toggle).toHaveCount(0);
  await page.goto("/account");
  await unlock(page, family.password);
  await toggle.uncheck();
  await expect(toggle).toBeEnabled();
  await page.getByRole("main").getByRole("link", { name: "Choose a player", exact: true }).first().click();
  await page.getByRole("button", { name: "Play as Sam" }).click();
  await expect(page.getByRole("heading", { name: /Today for Sam/ })).toBeVisible();
  await page.goto("/scoreboard");
  await expect(page.getByRole("heading", { name: "Alex" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Sam" })).toBeVisible();
  expect((await page.request.put("/api/avatar", { data: { ...starter, hat: "crown" } })).status()).toBe(403);
  expect(
    (await page.request.put("/api/avatar", { data: { ...starter, color: "#3DB7FF" } })).ok(),
  ).toBeTruthy();
});

test("responsive pages and keyboard play", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      start.call(this, when, offset, duration);
      if (this.buffer && duration) document.body.dataset.spoken = String(duration);
    };
  });
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/account", "/hub", "/play/focus?level=1", "/play/math?level=1"]) {
      await page.goto(path);
      if (path.startsWith("/play")) {
        await expect(page.getByRole("button", { name: "Speak" })).toBeVisible();
        expect(
          await page.locator("main section button").evaluateAll((nodes) =>
            nodes.every((n) => {
              const r = n.getBoundingClientRect();
              return r.width >= 64 && r.height >= 64;
            }),
          ),
        ).toBeTruthy();
        await expect(page.locator("[data-mood]")).toHaveCSS("animation-name", "none");
        await expect(page.locator("body")).not.toHaveAttribute("data-spoken", /.+/);
        await page.getByRole("button", { name: "Speak" }).click();
        await expect(page.locator("body")).toHaveAttribute("data-spoken", /.+/);
        await page.getByRole("button", { name: "Break" }).click();
        await page.getByRole("button", { name: "Ready" }).click();
      }
      await fits(page);
    }
  }
  await page.getByRole("button", { name: "12", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "13", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Try the next one.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "16", exact: true }).click();
  await expect(page.getByRole("button", { name: "14", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "15", exact: true }).click();
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  await test.step("play remaining games at phone width", () => playRemaining(page));
});

test("Pip keeps typed messages enabled after parent confirmation and unrelated saves", async ({
  page,
  family,
}) => {
  const settings = page.getByRole("region", { name: "Pip settings" });
  const typing = settings.getByRole("switch", { name: "Typed messages" });
  const permission = settings.getByText("Conversation permissions", { exact: true });
  const password = settings.getByLabel(/^Parent password/i);
  const path = "/api/pip/children/" + family.alex + "/preferences";
  await page.goto("/account");
  await unlock(page, family.password);
  await permission.click();
  await expect(typing).not.toBeChecked();
  await typing.click();
  await expect(password).toHaveCount(0);
  await expect(typing).not.toBeChecked();
  const confirmed = page.waitForResponse(
    (res) => res.url().endsWith(path) && res.request().method() === "PUT",
  );
  await settings.getByRole("button", { name: "Confirm permission" }).click();
  expect((await confirmed).status()).toBe(200);
  await expect(typing).toBeChecked();
  await expect(password).toHaveCount(0);
  await expect(settings.getByRole("status")).toContainText("Typed messages are on for Alex");
  await page.reload();
  await permission.click();
  await expect(typing).toBeChecked();
  await expect(password).toHaveCount(0);
  // A different tab revokes permission. Saving an unrelated change must not
  // attempt to re-enable typing from this tab's stale copy of the settings.
  const preferences = await (await page.request.get(path)).json();
  expect((await page.request.put(path, { data: { ...preferences, freeText: false } })).ok()).toBeTruthy();
  await settings.getByLabel("Interaction style").selectOption("friendly");
  await expect(settings.getByLabel("Interaction style")).toHaveValue("friendly");
  await expect(typing).not.toBeChecked();
  await expect(settings.getByRole("alert")).toHaveCount(0);
  // A subsequent grant made in another tab must survive an unrelated save too.
  expect(
    (
      await page.request.put(path, {
        data: { ...preferences, freeText: true },
      })
    ).ok(),
  ).toBeTruthy();
  await settings.getByLabel("Interaction style").selectOption("coach");
  await expect(settings.getByLabel("Interaction style")).toHaveValue("coach");
  await expect(typing).toBeChecked();
  await expect(settings.getByRole("switch", { name: "AI conversations" })).not.toBeChecked();
  await expect(settings.getByRole("switch", { name: "Microphone access" })).not.toBeChecked();
});

test("Pip uses scripted turns, respects quiet time, and lets the parent delete history", async ({
  page,
  family,
}) => {
  const launches = page.getByRole("button", { name: "Talk to Pip", exact: true });
  const dialog = page.getByRole("dialog", { name: "Talk to Pip" });
  const history = page.getByRole("region", { name: "Pip history" });
  const settings = page.getByRole("region", { name: "Pip settings" });
  let turns = 0;
  page.on("request", (req) => {
    if (req.method() === "POST" && /conversations(?:$|.*messages$)/.test(req.url())) turns++;
  });
  await page.goto("/account");
  await unlock(page, family.password);
  const style = settings.getByLabel("Interaction style");
  await expect(style).toHaveValue("coach");
  await style.selectOption("custom");
  await expect(style).toHaveValue("custom");
  await expect(settings.getByRole("switch", { name: "Educational hints" })).toBeVisible();
  await page.reload();
  await expect(style).toHaveValue("custom");
  for (const mode of ["minimal", "quiet", "off", "coach"]) {
    await style.selectOption(mode);
    await expect(style).toHaveValue(mode);
    await expect(style).toBeEnabled();
    await expect(launches).toHaveCount(0);
  }
  await expect(style).toHaveValue("coach");
  await style.selectOption("friendly");
  await expect(style).toHaveValue("friendly");
  await settings.getByText("Conversation permissions", { exact: true }).click();
  const typing = settings.getByRole("switch", { name: "Typed messages" });
  await expect(typing).not.toBeChecked();
  await typing.click();
  await settings.getByRole("button", { name: "Confirm permission" }).click();
  await expect(typing).toBeChecked();
  await expect(settings.getByRole("switch", { name: "AI conversations" })).not.toBeChecked();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("main").getByRole("link", { name: "Choose a player", exact: true }).first().click();
  await page.getByRole("button", { name: "Play as Alex" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("textbox")).toHaveCount(0);
  expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBeFalsy();
  await expect(dialog.getByText("Yes, let's play")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Skip" }).click();
  await expect(dialog.getByText(/Hi Alex! I'm Pip/).first()).toBeVisible();
  await dialog.getByText("Yes, let's play").click();
  await expect(dialog.getByRole("link", { name: "See the games" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await launches.focus();
  await page.keyboard.press("Enter");
  await dialog.getByText("Say something else").click();
  const input = dialog.getByLabel("Message for Pip");
  await expect(input).not.toBeFocused();
  await input.fill("I feel tired");
  await input.press("Enter");
  await expect(dialog.getByText(/A break is a good idea/).first()).toBeVisible();
  expect(turns).toBe(3);
  await dialog.getByText("Earlier in this chat").click();
  await expect(dialog.getByRole("list")).toContainText("You · Yes, let's play");
  await expect(dialog.getByRole("button", { name: "Speak a message" })).toHaveCount(0);
  await dialog.getByRole("button", { name: /Hide for a quiet screen/ }).click();
  await expect(page.locator('img[alt="Pip"]')).toHaveCount(0);
  await page.goto("/account");
  await unlock(page, family.password);
  await expect(launches).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await expect(history.locator("summary").last()).toBeVisible();
  await history.locator("summary").last().click();
  await expect(history.getByText(/I feel tired/)).toBeVisible();
  await fits(page);
  page.on("dialog", async (prompt) => {
    expect(prompt.message()).toContain("Alex");
    await prompt.accept();
  });
  await history.getByRole("button", { name: "Delete conversation" }).click();
  await expect(history.locator("summary")).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("main").getByRole("link", { name: "Choose a player", exact: true }).first().click();
  await page.getByRole("button", { name: "Play as Alex" }).click();
  await launches.click();
  await expect(dialog.getByText("Say something else")).toBeVisible();
  const fact = dialog.locator('[aria-live="polite"]');
  const another = dialog.getByRole("button", { name: "Another fact" });
  await dialog.getByRole("button", { name: "Fun fact" }).click();
  await expect(another).toBeVisible();
  const firstFact = await fact.innerText();
  await another.click();
  await expect
    .poll(async () => {
      const text = await fact.innerText();
      return text.length > 0 && text !== firstFact;
    })
    .toBe(true);
  await expect(another).toBeVisible();
  await another.click();
  await expect(dialog.getByRole("button", { name: "Talk again" })).toBeVisible();
  await expect(another).toHaveCount(0);
  await page.goto("/account");
  await unlock(page, family.password);
  await history.getByText("Clear all conversations").click();
  await expect(dialog).toHaveCount(0);
  await expect(history.getByText(/No saved conversations/)).toBeVisible();
  await settings.getByRole("switch", { name: "Enable Pip" }).click();
  await expect(launches).toHaveCount(0);
  await expect(settings.getByRole("switch", { name: "Enable Pip" })).toBeEnabled();
  await page.reload();
  await expect(settings.getByRole("switch", { name: "Enable Pip" })).not.toBeChecked();
  await expect(history.getByText(/No saved conversations/)).toBeVisible();
  await expect(launches).toHaveCount(0);
  expect(
    (await page.request.patch("/api/children/" + family.sam, { data: { calmMode: true } })).ok(),
  ).toBeTruthy();
  expect(
    (await page.request.post("/api/children/" + family.sam + "/select", { data: {} })).ok(),
  ).toBeTruthy();
  await page.goto("/hub");
  await expect(launches).toHaveCount(1);
  await expect(page.locator("[data-pose]")).toHaveCSS("animation-name", "none");
  await expect(dialog).toHaveCount(0);
  await launches.click();
  // Sam has separate permissions and can practice without sending any free text.
  await expect(dialog.getByLabel("Message for Pip")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Practice with Pip" }).click();
  const picker = dialog.getByRole("combobox", { name: "Practice with Pip" });
  await picker.selectOption("division");
  const lesson = dialog.getByRole("group", { name: "Pip’s lesson" });
  await lesson.getByRole("button", { name: "Next step" }).click();
  await lesson.getByRole("button", { name: "Next step" }).click();
  for (let n = 0; n < 12; n++)
    await lesson.getByRole("button", { name: new RegExp("^Basket " + (1 + (n % 3)) + ",") }).click();
  await lesson.getByRole("button", { name: "4", exact: true }).click();
  await expect(lesson.getByText(/You figured it out/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Skip" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // A microphone opt-in may only populate a draft, even on a supported device.
  const path = "/api/pip/children/" + family.sam + "/preferences";
  const prefs = await (await page.request.get(path)).json();
  expect(
    (
      await family.parent.put(path, {
        data: { ...prefs, freeText: true, microphone: true },
      })
    ).ok(),
  ).toBeTruthy();
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {
        processLocally = false;
        onresult?: (event: { results: { transcript: string }[][] }) => void;
        onend?: () => void;
        start() {
          if (!this.processLocally) throw new Error("Local speech required");
          this.onresult?.({ results: [[{ transcript: "4 + 3" }]] });
          this.onend?.();
        }
        abort() {
          this.onend?.();
        }
      },
    });
  });
  await page.reload();
  await launches.click();
  const speak = dialog.getByRole("button", { name: "Speak a message" });
  await expect(speak).toBeVisible();
  const beforeDraft = turns;
  await speak.click();
  await expect(input).toHaveValue("4 + 3");
  expect(turns).toBe(beforeDraft);
  await dialog.getByRole("button", { name: "Send", exact: true }).click();
  await expect(lesson).toHaveAttribute("data-lesson", "addition");
  expect(turns).toBe(beforeDraft + 1);
  await input.fill("another one");
  await input.press("Enter");
  await expect(dialog).toContainText("Start with 8 apples. Add 6 more.");
  await expect(lesson).toHaveAttribute("data-lesson", "addition");
  await input.fill("Maybe later");
  await input.press("Enter");
  await expect(dialog).toHaveCount(0);
  expect((await (await page.request.get(path)).json()).dismissedUntil).toBeTruthy();
  await launches.click();
  await expect(input).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Family stars" }).click();
  await page.waitForURL("**/scoreboard");
  await expect(launches).toHaveCount(1);
});

async function playRemaining(page: Page) {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  async function start(skill: string) {
    await page.goto("/play/" + skill + "?level=1");
    await expect(button("Break")).toBeVisible();
    await expect(button("Ask Pip")).toHaveCount(0);
    await expect(button("Talk to Pip")).toHaveCount(0);
    await fits(page);
  }
  async function complete() {
    await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  }
  async function pick(name: string) {
    const result = page.waitForResponse((res) => res.url().endsWith("/attempts"));
    await button(name).click();
    expect((await result).ok()).toBeTruthy();
  }
  await start("pencil");
  for (const points of [
    [[10, 75], [30, 35], [50, 15], [70, 35], [90, 75]],
    [[10, 70], [25, 25], [50, 50], [75, 25], [90, 70]],
    [[10, 25], [30, 70], [50, 85], [70, 70], [90, 25]],
  ]) {
    const canvas = page.getByRole("application");
    const rect = (await canvas.boundingBox())!;
    const response = page.waitForResponse((res) => res.url().endsWith("/attempts"));
    for (const [i, [x, y]] of points.entries()) {
      await page.mouse.move(rect.x + (rect.width * x) / 100, rect.y + (rect.height * y) / 100, {
        steps: i ? 10 : 1,
      });
      if (!i) await page.mouse.down();
    }
    await page.mouse.up();
    expect((await (await response).json()).correct).toBeTruthy();
    await expect(page.locator("main [data-mood=cheer]")).toBeVisible();
    if (points[0][1] !== 25) await expect(button("Hint me")).toBeEnabled();
  }
  await complete();
  await start("hands");
  for (const taps of ["alla", "laal", "aala"]) {
    const response = page.waitForResponse((res) => res.url().endsWith("/attempts"));
    for (const key of taps) await page.keyboard.press(key);
    expect((await (await response).json()).correct).toBeTruthy();
    if (taps !== "aala") await expect(button("Hint me")).toBeEnabled();
  }
  await complete();
  await start("shapes");
  for (const name of ["triangle", "square", "pentagon"]) await pick(name);
  await complete();
  await start("logic");
  for (const name of ["square", "green", "small"]) await pick(name);
  await complete();
  await start("memory");
  await button("Ready").click();
  for (const color of ["blue", "red", "yellow"]) await button(color).click();
  await pick("red");
  await expect(page.getByText("Watch again", { exact: true })).toBeVisible();
  for (const tokens of [
    ["red", "blue", "yellow", "green"],
    ["green", "yellow", "blue", "red"],
    ["green", "blue", "yellow", "blue"],
  ]) {
    await button("Ready").click();
    for (const token of tokens.slice(0, -1)) await button(token).click();
    await pick(tokens.at(-1)!);
  }
  await complete();
  await start("story");
  for (const choice of ["Open the door", "Share one", "One half", "Thanks! Shall we split it?", "Making a wish", "Finish the story"])
    await pick(choice);
  await complete();
  await start("stopgo");
  await pick("star");
  await expect(page.getByRole("heading", { name: "Wait. Keep still." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tap the shape heart." })).toBeVisible();
  await pick("heart");
  await pick("circle");
  await complete();
}

test("Pirate Math teaches and replays without a separate launcher or giving away the answer", async ({ page, family }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 320, height: 800 });
  const childApi = "/api/pip/children/" + family.alex;
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const sheet = page.locator("[data-motion][data-active=true]");
  let hints = 0;
  let attempts = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/hint")) hints++;
    if (req.url().endsWith("/attempts")) attempts++;
  });
  await page.goto("/play/math?level=1");
  await expect(button("Hint me")).toBeVisible();
  await expect(button("Ask Pip")).toHaveCount(0);
  await button("12").click();
  await expect(page.getByText("Take another look and try again.")).toBeVisible();
  await button("14").click();
  await expect(sheet).toBeVisible();
  await expect(sheet).not.toContainText(/\b(13|thirteen)\b/i);
  await button("Skip").click();
  expect(hints).toBe(0);
  await button("Hint me").click();
  await expect(sheet).toBeVisible();
  await button("Skip").click();
  await button("Hint me").click();
  await expect(sheet).toBeVisible();
  await button("Skip").click();
  await fits(page);
  expect(attempts).toBe(2);
  expect(hints).toBe(0);
  await button("13").click();
  await expect(page.getByText("Try the next one.")).toBeVisible();
  const history = await family.parent.get(childApi + "/conversations");
  expect((await history.json()).assistance).toContainEqual(expect.objectContaining({
    activityId: "math", kind: "visual", acceptedAt: expect.any(String), solvedAt: expect.any(String),
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Hint me").click();
  await expect(sheet).toHaveAttribute("data-reduced", "true");
  await button("Skip").click();
  await page.reload();
  await expect(page.getByText("Welcome back. Pick up here.")).toBeVisible();
  await expect(button("Ask Pip")).toHaveCount(0);
  await button("Hint me").click();
  await expect(sheet).toBeVisible();
  await button("Skip").click();
  expect(hints).toBe(1);
  await page.goto("/account");
  await unlock(page, family.password);
  const parent = page.getByRole("region", { name: "Pip history" });
  await parent.locator("summary").filter({ hasText: "Pirate Math" }).click();
  await expect(parent.getByText(/Demonstration.*solved afterward/)).toBeVisible();
  page.once("dialog", (confirmation) => confirmation.accept());
  await parent.getByRole("button", { name: "Delete session help" }).click();
  await expect(parent.getByText("Help during play")).toHaveCount(0);
  expect((await (await page.request.get(childApi + "/preferences")).json()).preferredHelpByActivity).toEqual({});
});

test("the signed-in homepage keeps the banner art without the Pip launcher or its space", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  const talk = page.getByRole("button", { name: "Talk to Pip", exact: true });
  const hero = page.locator('section[aria-labelledby="hero-title"]');
  await page.goto("/about");
  await expect(talk).toBeVisible();
  await page.getByRole("banner").getByRole("link", { name: "PipQuiz home" }).click();
  await expect(hero).toBeVisible();
  await expect(page.locator("[data-pip-dock]")).toHaveCount(0);
  await expect(talk).toHaveCount(0);
  await expect(hero.locator("svg[data-pip-state]")).toBeVisible();
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await fits(page);
    const header = await page.getByRole("banner").boundingBox();
    expect((await hero.boundingBox())!.y).toBeCloseTo(header!.y + header!.height, 0);
  }
  await page.getByRole("contentinfo").getByRole("link", { name: "About Us" }).click();
  await expect(talk).toBeVisible();
});

test("one Pip keeps a conversation across layouts and yields to games and menus", async ({
  page,
  family,
}) => {
  expect(family.alex).toBeTruthy();
  const stage = page.locator("[data-pip-stage]");
  const dialog = page.getByRole("dialog", { name: "Talk to Pip" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  let starts = 0;
  page.on("request", (req) => {
    if (req.method() === "POST" && req.url().endsWith("/conversations")) starts++;
  });
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto("/hub");
  await button("Talk to Pip").focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(button("Minimize Pip")).toBeFocused();
  await dialog.getByRole("button", { name: "Practice with Pip" }).click();
  await dialog.getByRole("combobox", { name: "Practice with Pip" }).selectOption("clock");
  const clock = dialog.locator('[data-lesson="clock"]');
  await button("Next step").click();
  await expect(clock).toContainText("Count by fives");
  await page.getByRole("link", { name: /Focus Find.*0 stars/ }).click();
  await expect(clock).toContainText("Count by fives");
  await expect(stage).toHaveCount(1);
  await page.getByRole("link", { name: /Odd one out/ }).click();
  await expect(button("Ask Pip")).toHaveCount(0);
  await expect(stage).toHaveCount(0);
  await expect(page.locator("svg[data-pip-state]")).toHaveCount(0);
  await page.getByRole("link", { name: "Focus Find", exact: true }).click();
  await expect(clock).toContainText("Count by fives");
  await page.getByRole("link", { name: "Go to hub" }).click();
  await expect(clock).toContainText("Count by fives");
  await expect(stage).toHaveCount(1);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(stage).toHaveAttribute("data-placement", "inline");
  await button("Menu").click();
  await expect(stage).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(clock).toBeVisible();
  await fits(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button("Talk to Pip")).toBeFocused();
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect(stage).toHaveAttribute("data-placement", "floating");
  await page.evaluate(() => {
    const protectedRegion = document.createElement("div");
    protectedRegion.setAttribute("data-pip-avoid", "");
    protectedRegion.style.cssText = "position:fixed;inset:0;pointer-events:none";
    document.body.append(protectedRegion);
  });
  await expect(stage).toHaveAttribute("data-placement", "inline");
  expect(starts).toBe(1);

  // A new document starts a fresh visit. A greeting should quietly withdraw if ignored.
  const path = "/api/pip/children/" + family.alex + "/preferences";
  const prefs = await (await page.request.get(path)).json();
  expect((await family.parent.put(path, { data: { ...prefs, preset: "friendly" } })).ok()).toBeTruthy();
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await expect(dialog).toBeVisible();
  await page.clock.fastForward(21_000);
  await expect(stage).toHaveAttribute("data-state", "hidden");
  await expect(dialog).toHaveCount(0);
  await expect(button("Talk to Pip")).toBeVisible();
  expect(starts).toBe(2);
});

test("Pip shows a close button on hover or keyboard focus and hides until asked", async ({
  page,
  family,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/hub");
  const talk = page.getByRole("button", { name: "Talk to Pip", exact: true });
  const hide = page.getByRole("button", { name: "Hide Pip" });
  await expect(talk.locator("svg[data-pip-state]")).toBeVisible();
  await expect(hide).toHaveCSS("opacity", "0");
  await expect(hide).toHaveCSS("pointer-events", "none");
  const box = await talk.boundingBox();
  await talk.hover();
  await expect(hide).toHaveCSS("opacity", "1");
  await expect(hide).toHaveCSS("pointer-events", "auto");
  const icon = await hide.locator("svg").boundingBox();
  expect(icon!.x + icon!.width / 2).toBeGreaterThan(box!.x + box!.width * 0.75);
  expect(icon!.y + icon!.height / 2).toBeLessThan(box!.y + box!.height * 0.25);
  expect(await talk.boundingBox()).toEqual(box);
  await page.mouse.move(0, 0);
  await expect(hide).toHaveCSS("opacity", "0");
  await talk.focus();
  await page.keyboard.press("Tab");
  await expect(hide).toBeFocused();
  await expect(hide).toHaveCSS("opacity", "1");
  await page.keyboard.press("Shift+Tab");
  await expect(talk).toBeFocused();
  await talk.hover();
  const dismissed = page.waitForResponse((res) => res.url().endsWith("/" + family.alex + "/dismiss"));
  await hide.click();
  expect((await dismissed).ok()).toBeTruthy();
  await expect(talk).toHaveText("Talk to Pip");
  await expect(hide).toHaveCount(0);
  await talk.click();
  await expect(page.getByRole("dialog", { name: "Talk to Pip" })).toBeVisible();
});

test("Pip points above the page without taking clicks, focus or a turn", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/hub");
  const overlay = page.locator("body > [data-pip-overlay]");
  const launcher = page.getByRole("button", { name: "Talk to Pip", exact: true });
  await expect(overlay).toHaveAttribute("data-pip-overlay", "activity");
  await expect(overlay).toHaveCSS("pointer-events", "none");
  await expect(overlay).toHaveAttribute("aria-hidden", "true");
  await overlay.locator('[data-part="thumb"]').first().waitFor();
  await page.locator('[data-pip-overlay][data-phase="point"]').waitFor();
  await expect(page.locator("svg[data-pip-state]")).toHaveCount(1);
  await expect(launcher).not.toBeFocused();
  await expect(overlay).toHaveCount(0);
  await expect(launcher.locator("svg[data-pip-state]")).toBeVisible();

  await launcher.press("Enter");
  const practice = page.getByRole("button", { name: "Practice with Pip" });
  await expect(overlay).toHaveAttribute("data-pip-overlay", "practice");
  await practice.click();
  await expect(overlay).toHaveAttribute("data-pip-overlay", "lesson");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(overlay).toHaveCount(0);
  await expect(launcher.locator("svg")).toHaveAttribute("data-still", "true");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: /Focus Find.*0 stars/ }).click();
  await expect(overlay).toHaveAttribute("data-pip-overlay", "level");
  await page.getByRole("link", { name: /Odd one out/ }).click();
  await expect(page.getByRole("button", { name: "Ask Pip" })).toHaveCount(0);
  await expect(overlay).toHaveCount(0);
  await expect(page.locator("svg[data-pip-state]")).toHaveCount(0);
});

test.describe("Animated teaching on touch tablets", () => {
  test.use({ hasTouch: true, isMobile: true, reducedMotion: "no-preference" });
  test("Hint me stays reachable without a separate launcher", async ({ page, family }) => {
    expect(family.alex).toBeTruthy();
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const board = page.locator("[data-game-board]");
    for (const [width, height] of [[600, 960], [768, 1024], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await page.goto("/play/math?level=1");
      await expect(button("Ask Pip")).toHaveCount(0);
      const before = await board.boundingBox();
      await button("Hint me").tap();
      await expect(page.locator("[data-motion-card=held]")).toBeVisible();
      await fits(page);
      await button("Skip").tap();
      await expect(button("Hint me")).toBeEnabled();
      await expect.poll(async () => (await board.boundingBox())?.width).toBeCloseTo(before!.width, 0);
      await fits(page);
    }
  });
});

for (const separate of [false, true]) {
  test("weekly reports · " + (separate ? "individual" : "household"), async ({ page, request, family }) => {
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    page.setDefaultTimeout(9000);
    const email = family.email;
    await page.goto("/play/math?level=1");
    await button("Break").click();
    await button("Ready").click();
    for (const answer of ["13", "16", "15"]) {
      const scored = page.waitForResponse((r) => r.url().endsWith("/attempts"));
      await button(answer).click();
      expect((await scored).ok()).toBeTruthy();
    }
    await expect(page.getByText("Level complete!")).toBeVisible();
    await page.goto("/account");
    await unlock(page, family.password);
    await page.getByRole("link", { name: /View progress/ }).click();
    await expect(page.getByRole("heading", { name: "Switch to parent" })).toHaveCount(0);
    await expect(page.getByText(/3 answers · 3 correct/)).toBeVisible();
    await expect(page.getByText(/1 break · 1 return/)).toBeVisible();
    const table = page.locator("details").filter({ hasText: "Daily table" });
    await table.locator("summary").click();
    await expect(table.getByRole("columnheader", { name: "Puzzles solved" })).toBeVisible();
    await expect(table.getByRole("cell", { name: "3", exact: true })).toBeVisible();
    await page.getByRole("combobox", { name: "Profile", exact: true }).selectOption(family.sam);
    await expect(page.getByText("No play recorded in this period")).toBeVisible();
    await page.getByRole("combobox", { name: "Profile", exact: true }).selectOption(family.alex);
    await page.getByRole("combobox", { name: "Period", exact: true }).selectOption("custom");
    await expect(page.getByLabel("Through")).toBeVisible();
    await expect(page.getByText(/3 answers · 3 correct/)).toBeVisible();
    await page.getByRole("button", { name: /Mathematics/ }).click();
    await page.locator("summary").filter({ hasText: "Pirate Math" }).click();
    await expect(page.getByText(/Best 3 stars/)).toBeVisible();
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await fits(page);
      if (process.env.PIPQUIZ_CHECK_DIR)
        await page.screenshot({
          path: process.env.PIPQUIZ_CHECK_DIR + "/report-" + width + ".png",
          fullPage: true,
        });
    }
    const optIn = page.getByLabel("Email me weekly progress reports");
    await expect(optIn).not.toBeChecked();
    await expect(button("Preview report")).toBeDisabled();
    await expect(button("Send test email")).toBeDisabled();
    await optIn.check();
    if (separate) await page.getByRole("combobox", { name: "Format", exact: true }).selectOption("each");
    await button("Save preferences").click();
    await expect(page.getByText("Weekly reports are on.")).toBeVisible();
    await button("Preview report").click();
    await expect(page.getByText(/A quiet week/)).toHaveCount(separate ? 2 : 1);
    await button("Send test email").click();
    await expect(page.getByText(/Test delivery queued/)).toBeVisible();
    let messages: { ID: string; Subject: string }[] = [];
    await expect
      .poll(
        async () => {
          const inbox = await request.get(mail + "/api/v1/search", { params: { query: "to:" + email } });
          messages = (await inbox.json()).messages.filter((m: { Subject: string }) =>
            m.Subject.includes("[Test]"),
          );
          return messages.length;
        },
        { timeout: 30000 },
      )
      .toBe(separate ? 2 : 1);
    const bodies = await Promise.all(
      messages.map(
        async (m) => (await (await request.get(mail + "/api/v1/message/" + m.ID)).json()).Text as string,
      ),
    );
    expect(bodies.join(" ")).toContain("Alex");
    expect(bodies.join(" ")).toContain("Sam");
    for (const text of bodies) {
      expect(text.includes("Alex") && text.includes("Sam")).toBe(!separate);
      expect(text).toContain("/account/reports?end=");
    }
    const dashboardPath = bodies[0].match(/\/account\/reports\?end=[^\s]+/)![0];
    await page.goto(dashboardPath);
    await expect(page.getByRole("heading", { name: "Switch to parent" })).toHaveCount(0);
    await expect(page.getByText("No play recorded in this period")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Profile", exact: true })).toHaveValue(
      separate ? /^(?!selected$).+/ : "selected",
    );
    const link = bodies[0].match(/\/reports\/unsubscribe#[\w-]+/)![0];
    await page.goto(link);
    await button("Stop weekly reports").click();
    await expect(page.getByText(/Unsubscribe request processed/)).toBeVisible();
    await page.goto("/account/reports");
    await expect(page.getByRole("heading", { name: "Switch to parent" })).toHaveCount(0);
    await expect(optIn).toBeVisible();
    await expect(optIn).not.toBeChecked();
    await page.getByRole("main").getByRole("link", { name: /Choose a player/ }).click();
    await page.getByRole("button", { name: "Play as Alex" }).click();
    await page.waitForURL("**/hub");
    await page.goto(dashboardPath);
    await unlock(page, family.password);
    await expect(page.getByRole("combobox", { name: "Profile", exact: true })).toHaveValue(
      separate ? /^(?!selected$).+/ : "selected",
    );
  });
}

test("a family can go from the tour to locked reports or a game without changing players", async ({
  page,
  family,
}) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Play today’s games" })).toHaveAttribute("href", "/hub");
  await main.getByRole("button", { name: "Watch the Tour" }).click();
  const dialog = page.getByRole("dialog", { name: "PipQuiz tour" });
  await expect(dialog.getByRole("link", { name: "Go to hub" })).toHaveAttribute("href", "/hub");
  await dialog.getByRole("link", { name: "Parent Dashboard" }).click();
  await expect(page.getByLabel(/^Parent password/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Learning calendar" })).toHaveCount(0);
  await page.goto("/account");
  await main.getByRole("link", { name: "Back to games" }).click();
  await expect(page.getByRole("heading", { name: /Today for Alex/ })).toBeVisible();
  await expect(page.locator('a[href="/play/shapes"]').first()).toBeVisible();
  await page.goto("/play/shapes?level=1");
  await expect(page.getByRole("heading", { name: "Match the shadow." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Watch the Tour", includeHidden: true })).toHaveCount(0);
  const response = await page.request.get("/api/children");
  const data = await response.json();
  expect(data.children.find((child: { active: boolean }) => child.active).id).toBe(family.alex);
});

test("Shape Shop keeps silhouettes and grouped shapes large at each screen size", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  await trackCelebrationAudio(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/play/shapes");
  await page.getByRole("link", { name: /Match the shadow/ }).click();
  const board = page.locator("[data-game-board]");
  const shapes = board.getByRole("img");
  await expect(shapes).toHaveCount(1);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect((await shapes.boundingBox())!.width).toBeGreaterThanOrEqual(112);
    expect((await board.locator("button svg").first().boundingBox())!.width).toBeGreaterThanOrEqual(56);
    await fits(page);
  }
  const heard: string[] = [];
  for (const [index, name] of ["triangle", "square", "pentagon"].entries()) {
    await expect(shapes).toHaveAccessibleName(name);
    await board.getByRole("button", { name, exact: true }).click();
    const celebration = page.getByRole("dialog", { name: "Congratulations!" });
    await expect(celebration).toBeVisible();
    await expect(celebration).toHaveAttribute("data-position", ["center", "left", "right"][index]);
    await expect(celebration.locator("i")).toHaveCount(54);
    await expect(celebration.getByRole("img", { name: /thumbs up/ })).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute("data-celebration-sounds", String(index + 1), { timeout: 2000 });
    heard.push((await page.locator("body").getAttribute("data-celebration-variant"))!);
    await expect(celebration).toBeHidden();
  }
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  await expect(page.getByText("Level 2 starts automatically in a moment.")).toBeVisible();
  await expect(page).toHaveURL(/\/play\/shapes\?level=2$/);
  // Count actual Web Audio starts so a prompt-only regression is detectable.
  await page.evaluate(() => {
    const start = AudioBufferSourceNode.prototype.start;
    let clips = 0;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (args[2]) document.body.dataset.speakClips = String(++clips);
    };
  });
  await page.getByRole("button", { name: "Speak", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-speak-clips", "2");
  await page.getByRole("button", { name: "Stop speaking" }).click();
  for (const [index, answer] of ["7", "9", "12"].entries()) {
    await board.getByRole("button", { name: answer, exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Congratulations!" })).toHaveAttribute("data-position", ["center", "left", "right"][index]);
    await expect(page.locator("body")).toHaveAttribute("data-celebration-sounds", String(index + 4), { timeout: 2000 });
    heard.push((await page.locator("body").getAttribute("data-celebration-variant"))!);
    await expect(page.getByRole("dialog", { name: "Congratulations!" })).toBeHidden();
  }
  await expect(page.getByRole("heading", { name: "Level complete!" })).toBeVisible();
  expect(new Set(heard.slice(0, 4)).size).toBe(4);
  expect(heard.slice(4)).toEqual(heard.slice(0, 2));
  await expect(page.getByText("Level 3 starts automatically in a moment.")).toBeVisible();
  await expect(page).toHaveURL(/\/play\/shapes\?level=3$/);
  await expect(shapes.first()).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const icons = await shapes.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()));
    expect(icons.every(icon => icon.width >= 64)).toBe(true);
    if (width === 320) expect(icons.at(-1)!.top).toBeGreaterThan(icons[0].top);
    await fits(page);
  }
});

test("Site help reaches Pip settings and games, and resets on a player change", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  const help = page.getByRole("button", { name: "Help", exact: true });
  const chat = page.getByRole("dialog", { name: "PipQuiz Help" });
  const input = chat.getByRole("textbox", { name: "Search Help" });
  const desktop = { width: 1280, height: 844 };
  await page.setViewportSize(desktop);
  await page.goto("/hub");
  const stage = page.locator("[data-pip-stage]");
  const checkCorner = async () => {
    await expect(stage).toHaveAttribute("data-placement", "floating");
    const pip = (await stage.boundingBox())!;
    const box = (await help.boundingBox())!;
    expect(box.x + box.width).toBeGreaterThan(desktop.width - 32);
    expect(box.y + box.height).toBeGreaterThan(desktop.height - 32);
    expect(Math.abs(pip.x + pip.width / 2 - box.x - box.width / 2)).toBeLessThan(2);
    expect(box.y - pip.y - pip.height).toBeGreaterThanOrEqual(0);
    expect(box.y - pip.y - pip.height).toBeLessThan(16);
  };
  await checkCorner();
  await help.click();
  await chat.getByRole("button", { name: "Minimize Help" }).click();
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.getByRole("contentinfo")).toBeInViewport();
  await checkCorner();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Talk to Pip", exact: true }).click();
  await page.getByRole("button", { name: "Site help" }).click();
  await expect(input).toBeFocused();
  await input.fill("How do I enable typed messages?");
  await input.press("Enter");
  await chat.getByRole("link", { name: "Pip settings" }).click();
  await expect(page).toHaveURL("/account#pip-settings");
  await unlock(page, family.password);
  const settings = page.getByRole("region", { name: "Pip settings" });
  await expect(settings.getByRole("heading")).toBeInViewport();
  await settings.getByText("Conversation permissions").click();
  await expect(settings.getByRole("switch", { name: "Typed messages" })).not.toBeChecked();
  await help.click();
  await expect(chat.getByRole("log")).not.toContainText("Conversation permissions");
  await page.getByRole("button", { name: "Minimize Help" }).click();
  await page.getByRole("main").getByRole("link", { name: "Choose a player", exact: true }).first().click();
  await page.getByRole("button", { name: "Play as Alex" }).click();
  await page.waitForURL("**/hub");
  await help.click();
  await input.fill("How do I find Pirate Math?");
  await input.press("Enter");
  await chat.getByRole("link", { name: "Pirate Math" }).click();
  await expect(page).toHaveURL("/play/math");
  await expect(help).toBeInViewport();
  await expect(help).toHaveCSS("position", "fixed");
  await fits(page);
  await help.click();
  await expect(chat.getByRole("log")).toContainText("Pirate Math");
  await input.fill("switch player");
  await input.press("Enter");
  await chat.getByRole("link", { name: "Choose a player" }).click();
  await expect(page).toHaveURL("/hub?choose=1");
  await page.getByRole("button", { name: "Play as Sam" }).click();
  await expect(page.locator("header")).toContainText("Playing as Sam");
  await help.click();
  await expect(chat.getByRole("log")).not.toContainText("Pirate Math");
  await input.fill("progress");
  await input.press("Enter");
  await chat.getByRole("link", { name: "Parent Dashboard" }).click();
  await expect(page.getByLabel(/^Parent password/i)).toBeVisible();
});

test("changing age groups keeps earned stars and opens harder levels", async ({ page, family }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/play/focus?level=1");
  await expect(page.getByRole("gridcell")).toHaveCount(9);
  for (const name of ["Sun", "Fish", "Leaf"]) {
    await page.getByRole("button", { name: new RegExp("^" + name + ",") }).click();
  }
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  await page.goto("/account");
  await unlock(page, family.password);
  const profile = page.getByRole("heading", { name: "Alex", exact: true }).locator("../..");
  await expect(profile.getByText("Sprout (ages 7–9)")).toBeVisible();
  await profile.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.locator("form").filter({ has: button("Save changes") });
  await edit.getByLabel("Scout (ages 10–12)").check();
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(profile.getByText("Scout (ages 10–12)")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Choose a player", exact: true }).first().click();
  await button("Play as Alex").click();
  await page.waitForURL("**/hub");
  await expect(page.getByRole("link", { name: /Focus Find.*3 stars/ })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 840 });
  await page.goto("/play/focus?level=2");
  const grid = page.getByRole("grid");
  await expect(grid.getByRole("gridcell")).toHaveCount(25);
  await fits(page);
  for (const tile of await grid.getByRole("button").all()) {
    const box = (await tile.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  for (const name of ["Filled star", "Spiral shell", "Seedling"]) {
    await grid.getByRole("button", { name: new RegExp("^" + name + ",") }).click();
  }
  await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  for (const [index, answers] of [["85", "37", "243"], ["56", "12", "180"], ["55", "50", "41"]].entries()) {
    await page.goto("/play/math?level=" + (index + 1));
    for (const answer of answers) {
      await button(answer).click();
    }
    await expect(page.getByText("You earned 3 stars.")).toBeVisible();
  }
});

test("account panels wrap without horizontal scrolling when resized", async ({ page, family }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/account");
  await unlock(page, family.password);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const link = page.getByRole("banner").getByRole("link", { name: "Account", exact: true });
    await expect(link).toBeInViewport();
    await expect(link.locator(".pq-icon")).toBeVisible();
    await link.click({ trial: true });
    await fits(page);
  }
  const row = (name: string) => page.getByRole("region", { name, exact: true });
  const profiles = row("Children");
  const progress = row("Progress and Pip");
  const security = row("Account security");
  await expect(profiles.getByRole("heading", { name: "Alex" })).toBeVisible();
  await expect(progress.getByRole("heading", { name: "Family progress" })).toBeVisible();
  const panels = progress.locator(":scope > :visible");
  await expect(panels).toHaveCount(4);
  await expect(page.getByRole("link", { name: "Progress for Alex" })).toHaveAttribute(
    "href", "/account/reports?child=" + family.alex,
  );
  for (const width of [1920, 1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const group of [profiles, progress, security, page.getByRole("contentinfo")]) {
      expect(await group.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    const columns = await panels.evaluateAll(nodes =>
      nodes.filter(node => node.getBoundingClientRect().top === nodes[0].getBoundingClientRect().top).length);
    expect(columns).toBe(width >= 768 ? 2 : 1);
    await fits(page);
  }
  await page.getByRole("navigation", { name: "Account sections" }).getByText("Pip settings").click();
  const settings = row("Pip settings");
  await expect(settings.getByRole("heading", { name: "Pip settings" })).toBeInViewport();
  await settings.getByText("Motion and audio").click();
  await expect(settings.getByLabel("Voice speed")).toBeVisible();
  await fits(page);
});

test("Story Dock speaks progressively stronger clues from Hint", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  await trackHintAudio(page);
  let charged = 0;
  page.on("request", req => { if (req.url().endsWith("/hint")) charged++; });
  await page.goto("/play/story?level=1");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(button("Ask Pip")).toHaveCount(0);
  await button("Hint me").click();
  await expect(page.locator("body")).toHaveAttribute("data-hints-played", "1");
  await button("Skip").click();
  await button("Hint me").click();
  await expect(page.locator("body")).toHaveAttribute("data-hints-played", "2");
  await button("Skip").click();
  await button("Hint me").click();
  await expect(page.locator("body")).toHaveAttribute("data-hints-played", "3");
  await button("Skip").click();
  await expect(page.getByRole("status").filter({ hasText: "Both paths work." })).toBeVisible();
  expect(charged).toBe(1);
  await button("Look outside").click();
  await button("Hint me").click();
  await expect(page.locator("body")).toHaveAttribute("data-hints-played", "4");
  await button("Skip").click();
  await expect(page.getByRole("status").filter({ hasText: "Picture what Jo is carrying." })).toBeVisible();
  expect(charged).toBe(2);

  await page.reload();
  await button("Hint me").click();
  await expect(page.locator("body")).toHaveAttribute("data-hints-played", "1");
  await button("Skip").click();
  await expect(page.getByRole("status").filter({ hasText: "Which thing could Jo put a cookie on?" })).toBeVisible();
});

test("Shape Shop replays an animated clue without charging another hint", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  await trackHintAudio(page);
  let charged = 0;
  page.on("request", req => { if (req.url().endsWith("/hint")) charged++; });
  await page.goto("/play/shapes?level=1");
  const board = page.locator("[data-pip-play]");
  const count = (n: number) => expect(page.locator("body")).toHaveAttribute("data-hints-played", String(n));
  await board.getByRole("button", { name: "Hint me", exact: true }).click();
  await count(1);
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  const boardCue = await page.locator("body").getAttribute("data-last-cue");
  await board.getByRole("button", { name: "Read hint again" }).click();
  await count(2);
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  expect(await page.locator("body").getAttribute("data-last-cue")).toBe(boardCue);
  await expect(page.getByRole("button", { name: "Ask Pip", exact: true })).toHaveCount(0);
  await board.getByRole("button", { name: "Hint me", exact: true }).click();
  await count(3);
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  expect(charged).toBe(1);
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await fits(page);
  }
});

test("avatar and game feedback works on phones, tablets and desktops", async ({ page, family }) => {
  expect(family.alex).toBeTruthy();
  await page.goto("/avatar");
  const preview = page.locator("section svg[aria-label='Pencil avatar']");
  const wink = page.getByRole("button", { name: "Wink", exact: true });
  await expect(wink).toBeEnabled();
  const smile = await preview.innerHTML();
  await wink.click();
  await expect.poll(() => preview.innerHTML()).not.toBe(smile);
  const paint = page.getByRole("group", { name: "Face paint", exact: true });
  const unpaintedDrawing = await preview.innerHTML();
  const plain = await preview.screenshot();
  await paint.getByRole("button", { name: "Tiger stripes" }).click();
  const stripes = await preview.screenshot();
  expect(stripes.equals(plain)).toBe(false);
  await paint.getByRole("button", { name: "Rosy cheeks" }).click();
  const cheeks = await preview.screenshot();
  expect(cheeks.equals(plain) || cheeks.equals(stripes)).toBe(false);
  await paint.getByRole("button", { name: "none", exact: true }).click();
  await expect.poll(() => preview.innerHTML()).toBe(unpaintedDrawing);
  await paint.getByRole("button", { name: "Tiger stripes" }).click();
  const glasses = page.getByRole("button", { name: "round glasses" });
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await glasses.scrollIntoViewIfNeeded();
    await expect(preview).toBeInViewport({ ratio: 1 });
    await glasses.click();
    await fits(page);
  }
  await page.getByRole("button", { name: "Save avatar" }).click();
  await expect(page.getByText("Your avatar is saved.")).toBeVisible();
  const savedDrawing = await preview.innerHTML();
  await page.reload();
  await expect(wink).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => preview.innerHTML()).toBe(savedDrawing);
  await expect(page.getByRole("button", { name: "Tiger stripes" })).toHaveAttribute("aria-pressed", "true");
  await expect(glasses).toHaveAttribute("aria-pressed", "true");

  await page.goto("/play/focus");
  const instruction = page.getByText("Find the picture that fits the clue. Look at every row before you choose.");
  await expect(instruction).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(instruction.locator("..")).toHaveCSS("background-color", "rgb(73, 50, 138)");
  const speak = page.getByRole("button", { name: "Speak", exact: true });
  for (const target of [speak.locator("span"), speak]) {
    await target.click();
    await expect(page.getByRole("button", { name: "Stop speaking" })).toBeVisible();
    await expect(speak).toBeVisible();
    await expect(page.getByText(/Couldn’t play the voice/)).toHaveCount(0);
  }
  await page.getByRole("link", { name: /Odd one out/ }).click();
  for (const [width, target] of [[320, "fish"], [768, "leaf"], [1280, "sun"]] as const) {
    await page.setViewportSize({ width, height: 740 });
    await page.getByRole("button", { name: "Change pictures" }).click();
    await expect(page.getByRole("heading", { name: "Find the " + target + "." })).toBeVisible();
    const title = await page.getByRole("heading", { name: "Find the " + target + "." }).boundingBox();
    const change = await page.getByRole("button", { name: "Change pictures" }).boundingBox();
    expect(change!.y - (title!.y + title!.height)).toBeGreaterThanOrEqual(15);
    await expect(page.getByRole("button", { name: new RegExp("^" + target + ",", "i") })).toBeVisible();
  }
  const attempt = page.waitForResponse(r => r.url().endsWith("/attempts"));
  await page.getByRole("button", { name: /^Sun,/ }).click();
  expect((await (await attempt).json()).correct).toBe(true);
  await page.goto("/play/math?level=1");
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    const sum = page.locator("[class*='calculation']").first();
    await expect(sum).toHaveText("8+5?");
    const operands = await sum.locator("span").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    expect(operands[0].bottom).toBeLessThanOrEqual(operands[1].top + 1);
    expect(operands[0].right).toBe(operands[1].right);
    await fits(page);
  }
  await page.goto("/play/pencil?level=1");
  const canvas = page.getByRole("application");
  await canvas.scrollIntoViewIfNeeded();
  const rect = (await canvas.boundingBox())!;
  const x = (n: number) => rect.x + rect.width * n / 100;
  const y = (n: number) => rect.y + rect.height * n / 100;
  const cdp = await page.context().newCDPSession(page);
  for (const input of ["touch", "mouse"]) {
    await expect(page.getByRole("button", { name: "Hint me" })).toBeEnabled();
    if (input === "touch") {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x(10), y: y(75) }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x(90), y: y(75) }] });
    } else {
      await page.mouse.move(x(10), y(75));
      await page.mouse.down();
      await page.mouse.move(x(90), y(75));
    }
    const line = canvas.locator("polyline");
    await expect(line).toHaveAttribute("points", /.+ .+/);
    const endX = await line.evaluate(node => {
      const { points } = node as SVGPolylineElement;
      return points.getItem(points.numberOfItems - 1).x;
    });
    expect(endX).toBeLessThan(16);
    const miss = page.waitForResponse(r => r.url().endsWith("/attempts"));
    if (input === "touch") await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    else await page.mouse.up();
    expect((await (await miss).json()).correct).toBe(false);
  }
  await cdp.detach();
  await page.goto("/play/kindness?level=1");
  await expect(page.getByRole("heading", { name: /sandwich.*What would you do/ })).toBeVisible();
});

test("a family can start from the hub and continue the saved turn on another visit", async ({page, family, browser, baseURL}) => {
  await page.goto("/hub");
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({width, height: 900});
    await expect(page.getByRole("link", {name: "Set up with a grown-up"})).toBeVisible();
    const sections = await page.locator("main h2").allTextContents();
    expect(sections.indexOf("All games")).toBe(0);
    expect(sections.indexOf("Bonus games")).toBeLessThan(sections.indexOf("Start a learning path"));
    expect(await page.locator("html, main, main section").evaluateAll(nodes =>
      nodes.every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true);
  }
  await page.getByRole("link", {name: "Set up with a grown-up"}).click();
  await unlock(page, family.password);
  await page.getByRole("button", {name: "Start this path"}).click();
  await page.getByRole("button", {name: "That’s me"}).click();
  await expect(page.getByRole("heading", {name: "Which one matches Pip’s card?"})).toBeVisible();
  await page.getByRole("button", {name: "circle", exact: true}).click();
  await expect(page.getByText("Look at Pip’s card. Try the other one.")).toBeVisible();
  await page.getByRole("button", {name: "triangle", exact: true}).click();
  await expect(page.getByText(/^Turn 1 of 5/)).toBeVisible();
  await page.getByRole("link", {name: "← Back to games"}).click();
  await expect(page.getByRole("heading", {name: "Today for Alex"})).toBeVisible();
  await expect(page.getByRole("region", {name: "Your progress"})).toBeVisible();
  await page.getByRole("link", {name: "Continue guided lesson"}).click();
  await page.getByRole("button", {name: "Ask Pip"}).click();
  const hint = page.getByText(/^Pip says: look for/);
  await expect(hint).toBeVisible();
  const savedHint = await hint.innerText();
  await page.close();

  const second = await browser.newContext({baseURL});
  try {
    const response = await second.request.post("/api/auth/login", {
      data: {email: family.email, password: family.password},
    });
    expect(response.ok()).toBe(true);
    const home = await second.newPage();
    await home.goto("/hub?choose=1");
    await home.getByRole("button", {name: "Play as Alex"}).click();
    await home.getByRole("link", {name: "Continue guided lesson"}).click();
    await expect(home.getByText(savedHint, {exact:true})).toBeVisible();
    await expect(home.getByText(/^Turn 1 of 5/)).toBeVisible();
  } finally {
    await second.close();
  }
});

test("home and hub resume Shape Shop on problem two without a guided path", async ({page, family, browser, baseURL}) => {
  expect(family.alex).toBeTruthy();
  await page.goto("/play/shapes?level=1");
  const board = page.locator("[data-game-board]");
  await board.getByRole("button", {name:"triangle", exact:true}).click();
  await expect(board.getByRole("img", {name:"square", exact:true})).toBeVisible();
  const cookies = await page.context().cookies();
  await page.close();
  const returned = await browser.newContext({baseURL});
  try {
    await returned.addCookies(cookies);
    const home = await returned.newPage();
    for (const route of ["/", "/hub"]) {
      await home.goto(route);
      const resume = home.getByRole("link", {name:/Continue where I left off.*Shape Shop.*problem 2/i});
      await expect(resume).toHaveAttribute("href", /^\/play\/shapes\?level=1&resume=[a-f0-9-]+$/);
      await resume.click();
      await expect(home.locator("[data-game-board]").getByRole("img", {name:"square", exact:true})).toBeVisible();
    }
  } finally {
    await returned.close();
  }
});
