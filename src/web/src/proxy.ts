import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { siteDesign } from "./server/siteDesign";
import { wwwRedirect } from "./server/apexHost";

export function proxy(request: NextRequest) {
  const dest = wwwRedirect(request.nextUrl.hostname, request.url);
  if (dest) return NextResponse.redirect(dest, 308);
  const response = NextResponse.next();
  if (siteDesign() !== "compare") return response;
  const { searchParams, pathname, protocol } = request.nextUrl;
  const design = searchParams.get("design");
  // A preview link is a document navigation. Never enroll on prefetch, assets,
  // server actions, or background API requests. Next merges the response
  // cookie into cookies() for the initial render, including auth redirects.
  if (
    request.method === "GET" &&
    (design === "nori" || design === "classic") &&
    request.headers.get("accept")?.includes("text/html") &&
    !request.headers.has("next-router-prefetch") &&
    !request.headers.has("rsc") &&
    !request.headers.get("purpose")?.includes("prefetch") &&
    !request.headers.get("sec-purpose")?.includes("prefetch") &&
    !/^\/(api|_next|brand|speak|tour)(\/|$)/.test(pathname)
  ) {
    response.cookies.set("pq_design", design === "nori" ? design : "", {
      path: "/", sameSite: "lax", httpOnly: false, secure: protocol === "https:",
      ...(design === "classic" && { maxAge: 0 }),
    });
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}
