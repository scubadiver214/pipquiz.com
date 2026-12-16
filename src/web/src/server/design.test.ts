import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";

function visit(path: string, options = {}) {
  return proxy(new NextRequest("https://www.pipquiz.com" + path, {
    headers: { accept: "text/html", ...options },
  })).cookies.get("pq_design");
}

describe("design preview navigation", () => {
  it("uses a session-only preference and can clear it", () => {
    const cookie = visit("/hub?choose=1&design=nori");
    expect(cookie).toMatchObject({ value: "nori", path: "/", httpOnly: false, secure: true, sameSite: "lax" });
    expect(cookie?.maxAge).toBeUndefined();
    expect(visit("/?design=classic")?.maxAge).toBe(0);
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
