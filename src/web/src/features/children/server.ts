// Server only. `next/headers` cannot be imported into a Client Component, so the build
// fails if this module is pulled into one.
import { cache } from "react";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "../auth/session";
import type { ChildrenList } from "./api";

export type { Child, ChildrenList } from "./api";

/** The server cookie name for the active child. Matches `SessionCookie.ChildCookieName` on the API. */
export const CHILD_COOKIE_NAME = "pq_child";

/**
 * Asks the API for this household's children, forwarding both `pq_session` (so the API
 * knows which household to scope to) and `pq_child` (so the API can mark the active
 * child). Call it from Server Components.
 *
 * - Returns `null` when there is no `pq_session` cookie, or when the API answers 401.
 *   A signed-out layout should not call this, but the null return keeps a stale-session
 *   case from showing an error page.
 * - Throws on any other response. An API outage must not look like "no children".
 *
 * This runs on the Next server and calls the API directly. The browser never calls the
 * API origin. `cache` dedupes multiple callers in the same render pass, so the app
 * layout's header and the account page's section both read one API body.
 */
export const getChildren = cache(async (): Promise<ChildrenList | null> => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!sessionCookie) return null;
  const childCookie = cookieStore.get(CHILD_COOKIE_NAME);

  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    throw new Error("API_URL is not set; cannot read child profiles.");
  }

  // Build the Cookie header by hand so the API sees both cookies with their raw values.
  const cookieHeader = childCookie
    ? `${SESSION_COOKIE_NAME}=${sessionCookie.value}; ${CHILD_COOKIE_NAME}=${childCookie.value}`
    : `${SESSION_COOKIE_NAME}=${sessionCookie.value}`;

  const url = new URL("/api/children", apiUrl);
  const response = await fetch(url, {
    headers: {
      cookie: cookieHeader,
      accept: "application/json",
    },
    // A children list must never be served from cache: slice 05 will branch off it.
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Children fetch failed: ${response.status}`);
  }

  return (await response.json()) as ChildrenList;
});
