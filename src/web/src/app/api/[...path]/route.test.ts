import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "./route";

const API_URL = "http://api.test:5088";

function context(...path: string[]) {
  return { params: Promise.resolve({ path }) };
}

describe("api proxy", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("API_URL", API_URL);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards the path, the query, and the Cookie header", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }));

    const request = new NextRequest("http://web.test/api/auth/me?x=1", {
      headers: { cookie: "pq_session=abc; pq_child=def", "x-forwarded-for": "203.0.113.10" },
    });
    const response = await GET(request, context("auth", "me"));

    expect(response.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${API_URL}/api/auth/me?x=1`);
    const sent = new Headers(init?.headers);
    expect(sent.get("cookie")).toBe("pq_session=abc; pq_child=def");
    expect(sent.get("x-forwarded-for")).toBe("203.0.113.10");
    expect(sent.has("host")).toBe(false);
    expect(init?.body).toBeUndefined();
  });

  it("keeps every Set-Cookie value separate", async () => {
    const upstreamHeaders = new Headers();
    upstreamHeaders.append("set-cookie", "pq_session=abc; Path=/; HttpOnly");
    upstreamHeaders.append("set-cookie", "pq_child=def; Path=/; HttpOnly");
    fetchMock.mockResolvedValue(
      new Response(null, { status: 204, headers: upstreamHeaders }),
    );

    const request = new NextRequest("http://web.test/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "a@b.co", password: "long-enough-1" }),
      headers: { "content-type": "application/json" },
    });
    const response = await POST(request, context("auth", "login"));

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([
      "pq_session=abc; Path=/; HttpOnly",
      "pq_child=def; Path=/; HttpOnly",
    ]);
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.method).toBe("POST");
    expect(new TextDecoder().decode(init?.body as ArrayBuffer)).toContain(
      "a@b.co",
    );
  });

  it("drops the upstream encoding and length, which fetch already undid", async () => {
    fetchMock.mockResolvedValue(
      new Response("{}", {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-encoding": "gzip",
          "content-length": "999",
        },
      }),
    );

    const response = await GET(
      new NextRequest("http://web.test/api/children"),
      context("children"),
    );

    expect(response.headers.get("content-type")).toBe("application/json");
    expect(response.headers.has("content-encoding")).toBe(false);
    expect(response.headers.has("content-length")).toBe(false);
  });

  it("passes an upstream error status and body through", async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        { title: "Unauthorized", status: 401 },
        { status: 401 },
      ),
    );

    const response = await GET(
      new NextRequest("http://web.test/api/auth/me"),
      context("auth", "me"),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      title: "Unauthorized",
      status: 401,
    });
  });

  it("answers 502 when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const response = await DELETE(
      new NextRequest("http://web.test/api/account", { method: "DELETE" }),
      context("account"),
    );

    expect(response.status).toBe(502);
    expect(response.headers.get("content-type")).toBe(
      "application/problem+json",
    );
  });

  it("answers 503 when API_URL is not set", async () => {
    vi.stubEnv("API_URL", "");

    const response = await GET(
      new NextRequest("http://web.test/api/auth/me"),
      context("auth", "me"),
    );

    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
