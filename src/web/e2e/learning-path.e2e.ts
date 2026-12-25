import { test, expect } from "@playwright/test";

test("an acknowledged first attempt and hint survive closing the browser, and all five stops reconcile", async ({ browser, baseURL }) => {
  const email = process.env.PIPQUIZ_PATH_TEST_EMAIL;
  const password = process.env.PIPQUIZ_PATH_TEST_PASSWORD;
  test.skip(!email || !password || !baseURL || !["localhost","127.0.0.1"].includes(new URL(baseURL).hostname), "Dedicated local pilot family required");
  const parent = await browser.newContext({baseURL});
  parent.setDefaultTimeout(15000);
  const credentials = {email,password};
  const login = async (api: typeof parent.request) => expect((await api.post("/api/auth/login",{data:credentials})).ok()).toBeTruthy();
  await login(parent.request);
  const response = await parent.request.post("/api/children",{data:{displayName:"Maya",ageBand:"seedling",soundOn:false,avatarColor:"#3DB7FF"}});
  expect(response.ok()).toBeTruthy();
  const {id} = await response.json();
  const route = "/api/learning-path/"+id;
  try {
    const first = await parent.newPage();
    await first.goto("/account/learning-path?child="+id);
    await first.getByRole("button",{name:"Start this path"}).click();
    await first.getByRole("button",{name:"That’s me"}).click();
    await first.getByRole("button",{name:"triangle",exact:true}).click();
    const rule = await first.locator("strong[aria-label]").getAttribute("aria-label");
    const choices = first.locator("button").filter({has:first.locator("b")});
    const wrong = (await choices.allTextContents()).find(label=>!label.includes(rule!))!;
    await choices.filter({hasText:wrong}).click();
    await expect(first.getByText("Check the card again.",{exact:false})).toBeVisible();
    await first.getByRole("button",{name:"Ask Pip"}).click();
    await expect(first.getByText("Pip says: look for",{exact:false})).toBeVisible();
    await first.close();
    const second = await browser.newContext({baseURL});
    second.setDefaultTimeout(15000);
    try {
      await login(second.request);
      expect((await second.request.post("/api/children/"+id+"/select")).ok()).toBeTruthy();
      const page = await second.newPage();
      await page.goto("/hub");
      await page.getByRole("link",{name:"Continue guided lesson"}).click();
      await expect(page.getByText("Pip says: look for "+rule+".")).toBeVisible();
      await second.setOffline(true);
      await page.getByRole("button",{name:"Ask Pip"}).click();
      await expect(page.getByText(/Saved on this device/)).toBeVisible();
      const prior = await (await parent.request.get(route)).json();
      expect((await parent.request.post(route+"/actions",{data:{run:prior.run,revision:prior.revision,actionId:crypto.randomUUID(),kind:"hint"}})).ok()).toBeTruthy();
      await second.setOffline(false);
      await expect(page.getByText(/Another visit changed/)).toBeVisible();
      await page.getByRole("button",{name:"Reload and retry"}).click();
      await expect(page.getByText("Pip says: look for "+rule+".")).toBeVisible();
      for (const width of [320,768,1280]) {
        await page.setViewportSize({width,height:900});
        expect(await page.locator("main, main section, main div").evaluateAll(nodes=>nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.scrollWidth,el.clientWidth]))).toEqual([]);
      }
      for (let i=0;i<25;i++) {
        if (i===12) {
          await page.getByRole("button",{name:"Pause",exact:true}).click();
          await expect(page.getByRole("heading",{name:"Take a break, Maya."})).toBeVisible();
          await page.getByRole("link",{name:"← Back to games"}).click();
          await expect(page.getByText("Sort it · 2 of 5 turns done")).toBeVisible();
          await expect(page.getByRole("heading", {name: "Today for Maya"})).toBeVisible();
          await expect(page.getByRole("region", {name: "Your progress"})).toBeVisible();
          const before=await (await second.request.get(route)).json();
          await page.goto("/play/shapes");
          await page.goto("/hub");
          expect((await (await second.request.get(route)).json()).revision).toBe(before.revision);
          await page.getByRole("button",{name:"Continue guided lesson"}).click();
          await expect(page.getByRole("heading",{name:"Tap the matching basket."})).toBeVisible();
        }
        if (i>0 && i%5===0) {
          await page.getByRole("button",{name:/Next lesson:/}).click();
          await expect(page.getByRole("heading",{name:"Which one matches Pip’s card?"})).toBeVisible();
          await page.getByRole("button").filter({has:page.locator("b")}).nth(1).click();
        }
        const target = await page.locator("strong[aria-label]").getAttribute("aria-label");
        const saved = page.waitForResponse(r=>r.url().endsWith("/actions") && r.request().method()==="POST");
        await page.getByRole("button",{name:target!,exact:true}).click();
        expect((await saved).ok()).toBeTruthy();
        await expect(page.getByText("Saved",{exact:true})).toBeVisible();
      }
      await expect(page.getByRole("heading",{name:"You finished your journey!"})).toBeVisible();
      const path = await (await second.request.get(route)).json();
      expect(path.turn).toBe(25);
      expect(path.actions).toHaveLength(35);
      await page.getByRole("link",{name:"Show my grown-up"}).click();
      await expect(page.getByRole("heading",{name:"Switch to parent"})).toBeVisible();
      await page.getByLabel(/^Parent password/).fill(password!);
      await page.getByRole("button",{name:"Switch to parent"}).click();
      await expect(page.getByText(/5 of 5 lessons complete/)).toBeVisible();
      await expect(page.getByText("Conflicting attempts on this device")).toBeVisible();
      await page.getByText("Find it · 5/5").click();
      await expect(page.getByText("4 first try without help · 0 unassisted retries · 1 with support.")).toBeVisible();
      await page.getByRole("button",{name:"Repeat with fresh examples"}).click();
      await expect(page.getByRole("heading",{name:"It’s Maya’s turn"})).toBeVisible();
      const fresh=await (await second.request.get(route)).json();
      expect(fresh.turn).toBe(0);
      expect(fresh.run).not.toBe(path.run);
    } finally { await second.close(); }
  } finally {
    await parent.request.post("/api/auth/parent",{data:{password}});
    await parent.request.delete("/api/children/"+id);
    await parent.close();
  }
});

test("public walkthrough and sample work without a profile",async ({page})=>{
  await page.goto("/how-it-works");
  const back = page.getByRole("button",{name:"Back",exact:true});
  await expect(back).toBeDisabled();
  await expect(page.getByRole("button",{name:"Read aloud"})).toHaveCount(0);
  for (const width of [320,768,1280]) {
    await page.setViewportSize({width,height:900});
    const rows = await page.locator('nav[aria-label="Walkthrough"]').evaluate(nav => {
      const [controls,links] = Array.from(nav.children,el=>el.getBoundingClientRect());
      return controls.bottom <= links.top && nav.scrollWidth <= nav.clientWidth;
    });
    expect(rows).toBe(true);
  }
  await page.getByRole("button",{name:"Next",exact:true}).click();
  await back.click();
  await expect(back).toBeDisabled();
  for (const title of ["Pass the device","Come back","See progress"]) {
    await page.getByRole("button",{name:"Next",exact:true}).click();
    await expect(page.getByRole("heading",{name:title})).toBeVisible();
  }
  await expect(page.getByRole("link",{name:"Set up my child"})).toHaveAttribute("href","/register");
  await page.getByRole("link",{name:"Try the interactive sample family"}).click();
  await expect(page.getByText("Sample family • Interactive preview")).toBeVisible();
  await page.getByRole("button",{name:"Parent view"}).click();
  await expect(page.getByText("PARENT HOME / MAYA")).toBeVisible();
});
