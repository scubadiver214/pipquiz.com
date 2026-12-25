import { getSessionCookieHeader } from "../auth/session";
import type { PathState } from "./model";

export function pilotFamily(id: string) {
  return process.env.PIPQUIZ_PATH_FAMILIES?.toLowerCase().split(",").some(value => value.trim() === id.toLowerCase()) ?? false;
}

export function pathEnabled(id: string) {
  return process.env.PIPQUIZ_PATH_FAMILIES === undefined || pilotFamily(id);
}

export async function getPath(child: string, history?:string): Promise<PathState | null> {
  const cookie = await getSessionCookieHeader();
  const response = await fetch(new URL("/api/learning-path/" + child + (history ? "?history="+encodeURIComponent(history) : ""), process.env.API_URL), {
    headers: { cookie: cookie ?? "" }, cache: "no-store",
  });
  if (response.status === 204) return null;
  if (history && response.status===404) return null;
  if (!response.ok) throw new Error("Could not load the learning path.");
  return response.json();
}
