import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { wwwRedirect } from "./server/apexHost";

export function proxy(request: NextRequest) {
  const dest = wwwRedirect(request.nextUrl.hostname, request.url);
  if (dest) return NextResponse.redirect(dest, 308);
  return NextResponse.next();
}
