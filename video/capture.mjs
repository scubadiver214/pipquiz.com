// This process owns both ends of the connection. There is no remote API fallback.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { resolve } from "node:path";

process.chdir(import.meta.dirname);
const web = resolve("../src/web");
const fromWeb = createRequire(web + "/package.json");
const { chromium, expect } = fromWeb("@playwright/test");
const fixture = JSON.parse(readFileSync("work/fixture.json"));
const alex = { ...fixture.children.children[0], soundOn: true };
assert.equal(alex.displayName, "Alex");
assert.equal(fixture.summary.report.stats.accuracy, 86);
const teachingOnly = process.argv.includes("--teaching-only");
const screens = teachingOnly ? JSON.parse(readFileSync("work/screens.json")) : {};
mkdirSync("work/screens", { recursive: true });
let selected = false;
let added = false;
let verified = false;
let finished = false;
let weekly = false;
const attempts = { shapes: ["a", "b", "c", "a"], math: ["b", "a", "c"] };

function replay(path, body, res) {
  if (path === "/api/auth/me")
    return selected ? { id: "demo", childMode: true, emailVerified: verified } : { id: "demo", displayName: "Pat Parent", email: "", emailVerified: verified, plan: "free" };
  if (path === "/api/children") {
    if (body) {
      assert.equal(body.displayName, "Alex");
      added = true;
      return alex;
    }
    return { children: added ? [{ ...alex, active: selected }] : [] };
  }
  if (path.endsWith("/select")) selected = true;
  else if (path === "/api/hub") return finished ? fixture.hub : fixture.hubBefore;
  else if (path === "/api/scoreboard")
    return finished ? fixture.scoreboard : { ...fixture.scoreboard, children: [] };
  else if (path.endsWith("/preferences")) return { ...fixture.preferences, sound: true, narration: true };
  else if (path.endsWith("/conversations")) return { conversations: [], assistance: [] };
  else if (path.startsWith("/api/play/activities/")) return fixture[path.split("/").at(-1)].levels;
  else if (path === "/api/play/sessions") {
    res.setHeader("X-Play-Next-Seq", "1");
    return fixture[body.activityId].start;
  } else if (path.startsWith("/api/play/sessions/")) {
    const [, , , , id, verb] = path.split("/");
    const game = Object.keys(attempts).find((key) => fixture[key].start.sessionId === id);
    const session = fixture[game];
    if (verb === "hint") return session.hint;
    if (verb === "attempts") {
      const index = body.seq - (game === "math" ? 2 : 1);
      assert.equal(body.response.choiceId, attempts[game][index]);
      return session.attempts[index];
    }
    assert.equal(verb, "complete");
    finished = game === "math";
  } else if (path === "/api/auth/parent") selected = false;
  else if (path === "/api/reports/summary") return weekly ? fixture.enabled : fixture.summary;
  else if (path === "/api/reports/settings") weekly = body.enabled;
  else if (path === "/api/reports/preview") return fixture.preview;
  else if (!path.endsWith("/assistance") && !path.startsWith("/api/reports/sessions/"))
    throw Error("Unexpected demo request " + path);
}

async function start(handler) {
  const server = createServer(handler).listen(0, "127.0.0.1");
  await once(server, "listening");
  return [server, "http://127.0.0.1:" + server.address().port];
}

const [api, apiUrl] = await start(async (req, res) => {
  const parts = [];
  for await (const part of req) parts.push(part);
  const path = new URL(req.url, "http://localhost").pathname;
  const data = replay(path, parts.length ? JSON.parse(Buffer.concat(parts)) : null, res);
  res.writeHead(data === undefined ? 204 : 200, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
});
process.env.API_URL = apiUrl;
process.env.NODE_ENV = "production";
const app = fromWeb("next")({ dev: false, dir: web });
await app.prepare();
const [site, origin] = await start(app.getRequestHandler());
const browser = await chromium.launch({ channel: process.env.PIPQUIZ_BROWSER || "chrome" });
const page = await browser.newPage({
  viewport: { width: 1120, height: 1000 }, deviceScaleFactor: 2,
  reducedMotion: "reduce", timezoneId: "UTC", locale: "en-US",
});
page.setDefaultTimeout(8000);
const role = (kind, name) => page.getByRole(kind, { name, exact: typeof name === "string" });
const button = (name) => role("button", name);
const heading = (name) => role("heading", name);
const link = (name) => role("link", name);
const go = (path) => page.goto(origin + path, { waitUntil: "networkidle" });
const parent = (locator) => locator.locator("..");
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/*", (route) =>
  new URL(route.request().url()).origin === origin ? route.continue() : route.abort());

async function shot(name, area, target) {
  await area.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await area.scrollIntoViewIfNeeded();
  const text = await area.innerText();
  assert.doesNotMatch(text, /@|[a-f0-9]{8}-[a-f0-9]{4}-|unsubscribe|could not load/i);
  const box = await area.boundingBox();
  const highlight = target && await target.boundingBox();
  if (target) assert.ok(highlight, "Missing target for " + name);
  // Save normalized bounds so the cursor follows responsive components after a rebuild.
  screens[name] = highlight ? [
    (highlight.x - box.x) / box.width, (highlight.y - box.y) / box.height,
    highlight.width / box.width, highlight.height / box.height,
  ] : null;
  await area.screenshot({ path: "work/screens/" + name + ".png", animations: "disabled" });
  console.log(name, Math.round(box.width), Math.round(box.height));
}

async function checkTour(destination) {
  const nav = role("navigation", "Main");
  await nav.getByRole("button", { name: "Watch the Tour" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('a[href="' + destination + '"]')).toBeVisible();
  await expect(dialog.locator('a[href="/account/reports"]')).toHaveCount(verified ? 1 : 0);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
}
// The game portion can be refreshed without replacing unchanged tour chapters.
async function captureTeachingGames() {
  await button("pentagon").waitFor();
  await expect(button("Watch the Tour")).toHaveCount(0);
  const problem = parent(page.locator("[data-game-board]"));
  const shadow = page.locator("[data-game-board] svg").first();
  await shot("shape", problem, shadow);
  await shot("guess", problem, button("pentagon"));
  await button("pentagon").click();
  const feedback = problem.getByRole("status");
  await expect(feedback).toContainText("try again");
  await shot("miss", problem, feedback);
  await shot("corners", problem, shadow);
  for (const shape of ["triangle", "square", "pentagon"]) {
    await page.locator('[data-game-board] svg[aria-label="' + shape + '"]').first().waitFor();
    await expect(shadow).toHaveAttribute("aria-label", shape);
    await shot(shape, problem, button(shape));
    await button(shape).click();
  }
  const result = parent(heading("Level complete!"));
  await shot("result", result);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await go("/play/math?level=1");
  await button("Hint me").waitFor();
  await shot("coins", problem);
  const game = page.locator("[data-pip-play]");
  await shot("ask", game, button("Hint me"));
  await button("Hint me").click();
  const motion = page.locator("[data-motion][data-active=true]");
  await expect(motion).toBeVisible();
  await expect(motion).toHaveAttribute("data-motion", "look");
  await expect(motion).toHaveAttribute("data-expanded", "true");
  await page.waitForTimeout(600);
  await button("Pause").press("Enter");
  await shot("offer", motion);
  await shot("clue", motion);
  await button("Resume").click();
  await expect(motion).toHaveAttribute("data-motion", "fill");
  await page.waitForTimeout(800);
  await button("Pause").press("Enter");
  await shot("lesson", motion);
  await shot("demo", motion);
  await button("Resume").click();
  await expect(motion).toHaveAttribute("data-motion", "left");
  await button("Pause").press("Enter");
  await shot("step", motion);
  await shot("try", motion, button("Skip"));
  await button("Skip").click();
  await shot("two", problem, button("13"));
  await button("13").click();
  await expect(problem).toContainText("9 + 7");
  await shot("break", problem, button("Break"));
  await button("Break").click();
  await shot("paused", parent(heading("Take a breath.")), button("Ready"));
  await button("Ready").click();
  await shot("four", problem, button("16"));
  await button("16").click();
  await expect(problem).toContainText("6 + 9");
  await shot("five", problem, button("15"));
  await button("15").click();
  await shot("mathresult", result);
  assert.ok(finished);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await go("/hub");
  const progress = role("region", "Your progress");
  await shot("badge", progress, progress.getByText("First Math"));
  await shot("studio", progress, link("Dress your avatar"));
  await go("/scoreboard");
  await shot("best", page.locator("main article"));
}

async function capture() {
  await go("/");
  await shot("home", page.locator('[aria-labelledby="hero-title"]'));
  await shot("bonus", page.locator('[aria-labelledby="bonus-games"]'), link(/Pip’s Pattern Lab/));
  await link("Try Pattern Lab").click();
  await button("Play").click();
  await role("group", "Workspace").waitFor();
  await shot("pattern", page.locator("main"), button(/^Tile 1,/));
  await button(/^Tile 1,/).click();
  await button(/^Spot 1,/).click();
  await shot("placed", page.locator("main"), button(/^Spot 1,/));
  await go("/register");
  await shot("register", parent(heading("Create your account")));
  await page.context().addCookies(["pq_session", "pq_child"].map((name) => ({
    name, value: "fictional", url: origin, httpOnly: true,
  })));
  await go("/");
  await checkTour("/account");
  verified = true;
  await go("/account");
  const form = heading("Add a child").locator("xpath=ancestor::form");
  await shot("add", form, form.locator('input[name="displayName"]'));
  await form.locator('input[name="displayName"]').fill("Alex");
  await form.locator('[value="sprout"]').check();
  await shot("band", form, form.getByRole("radiogroup"));
  await button("Add child").click();
  await button("Play as Alex").waitFor();
  const profile = parent(parent(heading("Alex")));
  await shot("select", profile, button("Play as Alex"));
  await button("Play as Alex").click();
  await page.waitForURL(origin + "/hub");
  const today = heading(/Today for Alex/);
  await shot("selected", parent(today), today);
  await checkTour("/hub");
  await shot("today", role("list", "Today’s activities"));
  await shot("catalog", page.locator('[aria-labelledby="activity-grid"]'), link(/^Shape Shop/));
  await link(/^Shape Shop/).click();
  await shot("level", page.locator("main ol"), link(/Match the shadow/));
  await link(/Match the shadow/).click();
  await captureTeachingGames();
  await go("/account");
  await shot("lock", page.locator("main form").filter({ has: button("Switch to parent") }), button("Switch to parent"));
  await page.locator('input[name="password"]').fill("demo");
  await button("Switch to parent").click();
  await shot("entry", parent(heading("Parent Dashboard")), link(/^View progress/));
  await link(/^View progress/).click();
  const profileSelect = page.locator("main select").first();
  const period = page.locator("main select").nth(1);
  await profileSelect.selectOption({ label: "Alex" });
  await period.selectOption("30");
  await page.getByText("86%", { exact: true }).first().waitFor();
  await shot("filters", parent(parent(period)), profileSelect);
  const metrics = parent(parent(page.getByText("86%", { exact: true }).first()));
  await shot("stats", metrics, metrics.locator("section").nth(2));
  const panel = (title) => heading(title).locator("xpath=ancestor::section[1]");
  const habits = panel("Practice habits");
  await shot("habits", habits, habits.getByText(/7 answers/));
  await shot("calendar", panel("Learning calendar"));
  const skills = panel("Skills practiced");
  const math = skills.getByRole("button", { name: /Math/ });
  await math.click();
  await shot("skills", skills, math);
  await shot("weekly", parent(heading("Parent Dashboard")), link(/^Weekly email settings/));
  const toggle = page.getByLabel("Email me weekly progress reports");
  const settings = page.locator("#preferences");
  await shot("off", settings.locator("fieldset").first(), toggle);
  await toggle.check();
  await shot("enable", settings.locator("fieldset").first(), toggle);
  await shot("profiles", settings.locator("fieldset").last(), page.getByLabel("Alex", { exact: true }));
  await shot("save", settings, button("Save preferences"));
  await button("Save preferences").click();
  await expect(button("Preview report")).toBeEnabled();
  await button("Preview report").click();
  await shot("preview", page.getByText(/Hi Pat Parent/));
  await toggle.uncheck();
  await shot("disable", settings, toggle);
  await button("Save preferences").click();
  await expect.poll(() => weekly).toBe(false);
  assert.deepEqual(errors, []);
  writeFileSync("work/screens.json", JSON.stringify(screens, null, 2));
}

try {
  if (teachingOnly) {
    verified = added = selected = true;
    await page.context().addCookies(["pq_session", "pq_child"].map((name) => ({
      name, value: "fictional", url: origin, httpOnly: true,
    })));
    await go("/play/shapes?level=1");
    await captureTeachingGames();
    assert.deepEqual(errors, []);
    writeFileSync("work/screens.json", JSON.stringify(screens, null, 2));
  } else await capture();
} finally {
  await browser.close();
  site.close();
  api.close();
  await app.close();
}
