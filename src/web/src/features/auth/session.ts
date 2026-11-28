// Server only. `next/headers` cannot be imported into a Client Component, so the build
// fails if this module is pulled into one.
import { cache } from "react";
import { cookies } from "next/headers";
import type { Parent } from "./api";

export type { Parent };

export const SESSION_COOKIE_NAME = "pq_session";

/**
 * Asks the API who the current parent is. Call it from Server Components.
 *
 * - Returns `null` when there is no `pq_session` cookie, or when the API answers 401.
 * - Throws on any other response. An API outage must not look like being logged out:
 *   the signed-in layout would send the parent to `/login` for no reason.
 *
 * This runs on the Next server and calls the API directly with the parent's cookie. The
 * browser never calls the API origin. A layout and its page both call this, and `cache`
 * makes that one API call per request.
 */
export const getParent = cache(async (): Promise<Parent | null> => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
  if (!sessionCookie) return null;

  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    throw new Error("API_URL is not set; cannot check the parent session.");
  }

  const url = new URL("/api/auth/me", apiUrl);
  const response = await fetch(url, {
    headers: {
      cookie: `${SESSION_COOKIE_NAME}=${sessionCookie.value}`,
      accept: "application/json",
    },
    // A session check must never be served from cache.
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Session check failed: ${response.status}`);
  }

  return (await response.json()) as Parent;
});
