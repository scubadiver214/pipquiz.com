import {test,expect} from "@playwright/test";

test("a parent reads an archived fix and reopens the original Pirate Math conversation",async({browser,baseURL})=>{
  const password=process.env.PIPQUIZ_SUPPORT_TEST_PASSWORD;
  const parentEmail=process.env.PIPQUIZ_SUPPORT_TEST_PARENT,staffEmail=process.env.PIPQUIZ_SUPPORT_TEST_STAFF;
  test.skip(!password || !parentEmail || !staffEmail || !baseURL || !["localhost","127.0.0.1"].includes(new URL(baseURL).hostname),"Local support test accounts required");
  const family=await browser.newContext({baseURL}),operator=await browser.newContext({baseURL});
  family.setDefaultTimeout(15000);
  operator.setDefaultTimeout(15000);
  try{
    for(const [context,email] of [[family,parentEmail],[operator,staffEmail]] as const){
      expect((await context.request.post("/api/auth/login",{data:{email,password}})).ok()).toBeTruthy();
    }
    const p=await family.newPage(),s=await operator.newPage();
    await p.goto("/contact?new=1");
    const subject="Pirate Math progress "+Date.now();
    await p.getByLabel("Subject",{exact:true}).fill(subject);
    await p.getByLabel("First message").fill("Why did progress disappear?");
    await p.getByRole("button",{name:"Start conversation"}).click();
    await expect(p.getByRole("heading",{name:subject})).toBeVisible();
    const target=new URL(p.url()).pathname;
    const id=target.split("/").pop();
    await s.goto("/admin/support?thread="+id);
    await s.getByLabel("Reply",{exact:true}).fill("Which device?");
    await s.getByRole("button",{name:"Send reply",exact:true}).click();
    await expect(s.getByText("Which device?",{exact:true})).toBeVisible();
    await p.reload();
    await p.getByLabel("Reply",{exact:true}).fill("Our tablet");
    await p.getByRole("button",{name:"Send reply",exact:true}).click();
    await expect(p.getByText("Our tablet",{exact:true})).toBeVisible();
    await p.goto("/contact");
    await s.reload();
    await s.getByLabel("Reply",{exact:true}).fill("Your progress is restored.");
    await s.getByRole("button",{name:"Send and resolve"}).click();
    await expect(s.getByRole("status")).toContainText("moved to Archive");
    await p.reload();
    await p.getByRole("button",{name:/^Archive/}).click();
    const row=p.locator("aside a").filter({hasText:subject});
    await expect(row).toContainText("Unread");
    await row.click();
    await expect(p.getByText("Your progress is restored.",{exact:true})).toBeVisible();
    const returning=await browser.newContext({baseURL});
    returning.setDefaultTimeout(15000);
    try {
      const deep=await returning.newPage();await deep.goto(target);
      await expect(deep).toHaveURL(/\/login\?support=/);
      await deep.getByLabel(/^Email/).fill(parentEmail!);
      await deep.getByLabel(/^Password/).fill(password!);
      await deep.getByRole("button",{name:"Log in",exact:true}).click();
      await expect(deep.getByText("Your progress is restored.",{exact:true})).toBeVisible();
      expect(new URL(deep.url()).pathname).toBe(target);
    } finally {await returning.close();}
    for(const width of [320,768,1280]){
      await p.setViewportSize({width,height:850});
      expect(await p.locator("main,main article,main section").evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).length)).toBe(0);
    }
    await p.getByLabel("Reopen and reply").fill("It happened again");
    await p.getByRole("button",{name:"Reopen and reply"}).click();
    await expect(p.getByText("It happened again",{exact:true})).toBeVisible();
    expect(new URL(p.url()).pathname).toBe(target);
  }finally{await family.close();await operator.close();}
});
