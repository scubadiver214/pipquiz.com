import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { siteDesign } from "./siteDesign";
import { proxy } from "../proxy";

function visit(path: string, options = {}) {
  return proxy(new NextRequest("https://www.pipquiz.com" + path, {
    headers: { accept: "text/html", ...options },
  })).cookies.get("pq_design");
}

describe("design preview navigation", () => {
  beforeEach(() => { vi.stubEnv("PIPQUIZ_SITE_DESIGN", undefined); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each(["classic", "nori"])("keeps %s independent of design cookies", mode => {
    vi.stubEnv("PIPQUIZ_SITE_DESIGN", mode);
    expect(siteDesign()).toBe(mode);
    expect(visit("/?design=nori")).toBeUndefined();
    expect(visit("/?design=classic")).toBeUndefined();
  });

  it("rejects unknown fixed designs instead of serving a different version", () => {
    vi.stubEnv("PIPQUIZ_SITE_DESIGN", "typo");
    expect(siteDesign).toThrow("PIPQUIZ_SITE_DESIGN");
  });

  it("stores either design for the browser session", () => {
    const cookie = visit("/hub?choose=1&design=nori");
    expect(cookie).toMatchObject({ value: "nori", path: "/", httpOnly: false, secure: true, sameSite: "lax" });
    expect(cookie?.maxAge).toBeUndefined();
    const classic = visit("/?design=classic");
    expect(classic?.value).toBe("classic");
    expect(classic?.maxAge).toBeUndefined();
  });

  it("ignores other traffic", () => {
    for (const path of ["/", "/?design=unknown", "/api/auth/me?design=nori", "/tour/v1/a?design=nori"]) {
      expect(visit(path)).toBeUndefined();
    }
    for (const headers of [{ purpose: "prefetch" }, { "sec-purpose": "prefetch" }, { rsc: "1" }, { accept: "application/json" }]) {
      expect(visit("/?design=nori", headers)).toBeUndefined();
    }
  });
});
