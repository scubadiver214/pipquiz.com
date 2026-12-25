import type { Appearance } from "../avatar/PencilKid";
import { redirect } from "next/navigation";
import { getSessionCookieHeader } from "@/features/auth/session";
import { type Child } from "@/features/children/server";

type Hub = {
  resume?: { sessionId: string; activityId: string; level: number; problem: number } | null;
  child: Child;
  plan: { activityId: string; title: string; href: string; done: boolean }[];
  activities: { activityId: string; title: string; bestStars: number; levelsCleared: number }[];
  studioUnlocked: boolean;
  avatar: Appearance | null;
  studioStars: number;
  totalStars: number;
  badges: string[];
};

export class HubUnavailable extends Error {}

export async function getHub(): Promise<Hub | null> {
  const cookie = await getSessionCookieHeader();
  if (!cookie) redirect("/login");
  const origin = process.env.API_URL;
  if (!origin) throw new Error("API_URL is required to read the daily plan.");
  let response: Response;
  try {
    response = await fetch(new URL("/api/hub", origin), {
      headers: { cookie }, cache: "no-store",
    });
  } catch (cause) {
    throw new HubUnavailable("Could not reach the hub", { cause });
  }
  if (response.status === 401) redirect("/login");
  if (response.status === 409) return null;
  if (!response.ok) throw new HubUnavailable(`Hub fetch failed: ${response.status}`);
  return response.json();
}
