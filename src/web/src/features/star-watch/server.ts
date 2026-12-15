import { analyze, seriesFor } from "./history";
import { suggest } from "./catalog";
import type { Appearance } from "../avatar/PencilKid";
import { getSessionCookieHeader } from "../auth/session";
import type { Run } from "./history";

const pilot = process.env.NODE_ENV === "development" && process.env.PIPQUIZ_FOCUS_PILOT;
export const collecting = pilot === "1";
export const focusEnabled = collecting || pilot === "read";

export type FamilyReport = {
  allowed: boolean; off: boolean; collecting: boolean; avatar: Appearance | null;
  today: string; due: string; device: string | null; zone: string | null; runs: Run[];
};
export type Player = {
  id: string; displayName: string; soundOn: boolean; pip: boolean; avatar: Appearance | null;
  available: boolean; first: boolean;
};

async function read<T>(path: string): Promise<T | null> {
  const cookie = await getSessionCookieHeader();
  if (!cookie || !process.env.API_URL) return null;
  try {
    const response = await fetch(new URL("/api/star-watch/" + path, process.env.API_URL),
      { headers: { cookie }, cache: "no-store", signal: AbortSignal.timeout(4000) });
    return response.ok ? await response.json() as T : null;
  } catch {
    // An optional check-in must never prevent access to the games.
    return null;
  }
}

export const getReport = (id: string) => focusEnabled ? read<FamilyReport>(id) : null;
export const getPlayer = (id: string) => collecting ? read<Player>(id + "/player") : null;

export type FocusSummary = { avatar: Appearance | null; action: string; description: string };

export async function focusSummary(id: string): Promise<FocusSummary | undefined> {
  const report = await getReport(id);
  if (!report) return;
  const { avatar, today, due, runs, off } = report;
  const { baseline, latest, stale } = analyze(seriesFor(runs, id).at(-1) ?? [], today);
  const practice = latest && !stale && !off ? suggest(latest.counts, baseline?.counts).game.title : null;
  const description = [
    off ? "Star Watch off" : "Star Watch",
    baseline && "Starting score on " + baseline.day,
    report.collecting && !off && due > today && "Next on " + due,
    practice && "Try " + practice,
  ].filter(Boolean).join(" · ");
  const action = off || !report.collecting ? "Settings and history" :
    due > today ? (latest ? "View progress" : "Try again on " + due) :
    latest ? "Start next check-in" : "Start first check-in";
  return { avatar, action, description };
}
