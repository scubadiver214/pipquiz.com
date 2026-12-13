import type { NextRequest } from "next/server";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

// Headers that belong to one connection, not to the message being relayed.
const HOP_BY_HOP = [
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

// fetch() sets its own host and length for the upstream request.
const REQUEST_SKIP = new Set([...HOP_BY_HOP, "host", "content-length"]);

// fetch() has already decoded the upstream body, so its encoding and length
// no longer describe what is sent on. Set-Cookie is appended one value at a
// time below, because copying it through Headers collapses the values.
const RESPONSE_SKIP = new Set([
  ...HOP_BY_HOP,
  "content-encoding",
  "content-length",
  "set-cookie",
]);

const NO_BODY_STATUS = new Set([204, 205, 304]);

function problem(status: number, title: string, detail: string) {
  return Response.json(
    { title, status, detail },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

async function proxy(request: NextRequest, context: RouteContext) {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    return problem(503, "API unavailable", "API_URL is not set.");
  }

  const { path } = await context.params;
  const upstreamPath = `/api/${path.map(encodeURIComponent).join("/")}`;
  const url = new URL(`${upstreamPath}${request.nextUrl.search}`, apiUrl);

  const headers = new Headers();
  for (const [name, value] of request.headers.entries()) {
    if (!REQUEST_SKIP.has(name.toLowerCase())) {
      headers.append(name, value);
    }
  }

  const hasRequestBody = request.method !== "GET" && request.method !== "HEAD";

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: request.method,
      headers,
      body: hasRequestBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      signal: request.signal,
    });
  } catch {
    return problem(502, "API unavailable", "The API did not answer.");
  }

  const responseHeaders = new Headers();
  for (const [name, value] of upstream.headers.entries()) {
    if (!RESPONSE_SKIP.has(name.toLowerCase())) {
      responseHeaders.append(name, value);
    }
  }
  for (const setCookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", setCookie);
  }

  return new Response(
    NO_BODY_STATUS.has(upstream.status) ? null : upstream.body,
    { status: upstream.status, headers: responseHeaders },
  );
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
