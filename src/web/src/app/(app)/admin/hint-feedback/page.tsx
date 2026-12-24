import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession, getSessionCookieHeader } from "@/features/auth/session";
import styles from "./feedback.module.css";

export const metadata = { title: "Hint feedback · PipQuiz Admin" };
const periods = [[7, "7 days"], [30, "30 days"], [90, "90 days"], [0, "All time"]] as const;
const games: Record<string, string> = {
  story: "Story Dock", shapes: "Shape Shop", pips: "Pip’s Math Puzzle", pattern: "Pattern Lab",
};
type Row = { activity: string; surface: string; clue: string; helpful: number; unhelpful: number };

export default async function HintFeedbackPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const parent = await getSession();
  if (!parent) redirect("/login");
  if (parent.childMode || !parent.canReviewHints) notFound();
  const value = (await searchParams).days;
  const days = periods.find(([period]) => String(period) === value)?.[0] ?? 30;
  const cookie = await getSessionCookieHeader();
  const response = await fetch(new URL("/api/admin/hint-feedback?days=" + days, process.env.API_URL), {
    headers: { cookie: cookie! }, cache: "no-store",
  });
  if (response.status === 401) redirect("/login");
  if (response.status === 403) notFound();
  if (!response.ok) throw new Error("Could not load hint ratings.");
  const rows: Row[] = await response.json();
  const helpful = rows.reduce((sum, row) => sum + row.helpful, 0);
  const unhelpful = rows.reduce((sum, row) => sum + row.unhelpful, 0);
  return <section className={styles.page}>
    <Link href="/account">← Account</Link>
    <h1>Hint feedback</h1>
    <nav aria-label="Feedback period">{periods.map(([period, label]) =>
      <Link key={period} href={`?days=${period}`} aria-current={period === days ? "page" : undefined}>{label}</Link>)}</nav>
    <p><strong>{helpful + unhelpful} ratings</strong> · {helpful} helpful · {unhelpful} unhelpful</p>
    {rows.length === 0 ? <p>No hints have been rated in this period.</p> : <>
      <h2>Ratings by hint</h2>
      <p>Hints with the most thumbs-down appear first.</p>
      <ul>{rows.map(row => <li key={JSON.stringify([row.activity, row.surface, row.clue])}>
        <small>{games[row.activity] ?? row.activity} · {row.surface === "coach" ? "Pip coaching" : "Game hint"}</small>
        <strong>{row.clue}</strong>
        <span>{row.helpful} helpful · {row.unhelpful} unhelpful · {Math.round(100 * row.helpful / (row.helpful + row.unhelpful))}% helpful</span>
      </li>)}</ul>
    </>}
  </section>;
}
