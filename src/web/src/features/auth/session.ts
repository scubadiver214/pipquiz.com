// Server only. `next/headers` cannot be imported into a Client Component, so the build
// fails if this module is pulled into one.
import { cache } from "react";
import { cookies } from "next/headers";
import type { Session } from "./api";

// Forward only the household ticket and the player cookie used by older sessions.
export const getSessionCookieHeader = cache(async () => {
  const jar = await cookies();
  const session = jar.get("pq_session");
  if (!session) return null;
  const child = jar.get("pq_child");
  return `pq_session=${session.value}` + (child ? `; pq_child=${child.value}` : "");
});

/**
 * Checks the browser session and its current mode. Call it from Server Components.
 *
 * - Returns `null` when there is no `pq_session` cookie, or when the API answers 401.
 * - Throws on any other response. An API outage must not look like being logged out:
 *   the signed-in layout would send the parent to `/login` for no reason.
 *
 * This runs on the Next server and calls the API directly with the parent's cookie. The
 * browser never calls the API origin. A layout and its page both call this, and `cache`
 * makes that one API call per request.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const cookie = await getSessionCookieHeader();
  if (!cookie) return null;
  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    throw new Error("API_URL is not set; cannot check the parent session.");
  }

  const url = new URL("/api/auth/me", apiUrl);
  const response = await fetch(url, {
    headers: {
      cookie,
      accept: "application/json",
    },
    // A session check must never be served from cache.
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Session check failed: ${response.status}`);
  }

  return (await response.json()) as Session;
});
