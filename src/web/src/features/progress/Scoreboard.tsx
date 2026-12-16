"use client";
import { useNori } from "../../components/nori/DesignContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { fetchChildrenFromBrowser } from "../children/api";
import { Badges, StudioProgress } from "./Rewards";
import styles from "./progress.module.css";
type Board = {
  showFamilyStars: boolean;
  studioStars: number;
  children: {
    id: string;
    displayName: string;
    starsBySkill: Record<string, number>;
    totalStars: number;
    badges: string[];
  }[];
};
const names: Record<string, string> = { hands: "Both Hands", stopgo: "Stop and Go" };
export default function Scoreboard({ summary = false }: { summary?: boolean }) {
  const nori = useNori();
  const client = useQueryClient();
  const family = useQuery({ queryKey: ["children"], queryFn: fetchChildrenFromBrowser });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const queryKey = ["scoreboard", family.data?.children.map((c) => [c.id, c.displayName, c.active])];
  const query = useQuery({
    queryKey,
    enabled: !!family.data,
    staleTime: 0,
    queryFn: async (): Promise<Board> => {
      const response = await fetch("/api/scoreboard", { cache: "no-store" });
      if (!response.ok) throw new Error();
      return response.json();
    },
  });
  async function change(showFamilyStars: boolean) {
    setSaving(true);
    setError(false);
    const previous = query.data;
    if (previous)
      client.setQueryData(queryKey, {
        ...previous,
        showFamilyStars,
        children: showFamilyStars
          ? previous.children
          : previous.children.filter((c) =>
              family.data?.children.some((p) => p.id === c.id && p.active),
            ),
      });
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showFamilyStars }),
      });
      if (!res.ok) throw new Error();
      await client.invalidateQueries({ queryKey: ["scoreboard"] });
    } catch {
      client.setQueryData(queryKey, previous);
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  const board = query.data;
  if (summary && !family.data?.children.length) return null;
  if (!board)
    return (
      <p role="status">
        {query.error || family.error ? "Could not load family stars." : "Loading stars…"}
      </p>
    );
  return (
    <section className={styles.card}>
      {summary ? (
        <>
          <h2>Family progress</h2>
          <p>
            Avatar Studio opens at {board.studioStars} stars, after a level in Math, Memory, and
            Kindness.
          </p>
        </>
      ) : null}
      {summary && <label className={styles.row}>
        Show everyone’s stars
        <input
          type="checkbox"
          checked={board.showFamilyStars}
          disabled={saving}
          onChange={(e) => void change(e.target.checked)}
        />
      </label>}
      {error && <p role="alert">Could not change this setting. Try again.</p>}
      {!board.children.length && <div><Link href="/hub?choose=1">Choose a player</Link></div>}
      {board.children.map((child) => (
        <article key={child.id}>
          <h2>{child.displayName}</h2>
          <StudioProgress showMeter={nori}
            stars={child.totalStars}
            threshold={board.studioStars}
            tracks={Object.keys(child.starsBySkill)}
          />
          {summary ? (
            <p>
              {["Math", "Memory", "Kindness"]
                .map(
                  (name) => name + (child.starsBySkill[name.toLowerCase()] ? " ✓" : " · still to try"),
                )
                .join("  /  ")}
            </p>
          ) : (
            <div className={styles.parts}>
              {Object.entries(child.starsBySkill).map(([name, count]) => (
                <span key={name}>
                  {names[name] ?? name[0].toUpperCase() + name.slice(1)} · {count} ★
                </span>
              ))}
            </div>
          )}
          <Badges badges={child.badges} />
          {nori && !summary && family.data?.children.some(p => p.active && p.id === child.id) && (
            <Link href="/avatar" prefetch={false}>Dress your avatar</Link>
          )}
        </article>
      ))}
      {summary && (
        <Link href="/scoreboard" prefetch={false}>
          View family stars
        </Link>
      )}
    </section>
  );
}
