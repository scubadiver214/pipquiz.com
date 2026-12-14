// Server only. `next/headers` cannot be imported into a Client Component, so the build
// fails if this module is pulled into one.
import { cache } from "react";
import { getSessionCookieHeader } from "../auth/session";
import type { ChildrenList } from "./api";

export type { Child, ChildrenList } from "./api";

/** Share a single profile list between the header and page during a server render. */
export const getChildren = cache(async (): Promise<ChildrenList | null> => {
  const cookie = await getSessionCookieHeader();
  if (!cookie) return null;

  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    throw new Error("API_URL is not set; cannot read child profiles.");
  }

  const url = new URL("/api/children", apiUrl);
  const response = await fetch(url, {
    headers: {
      cookie,
      accept: "application/json",
    },
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`Children fetch failed: ${response.status}`);
  }

  return (await response.json()) as ChildrenList;
});
