"use client";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchChildrenFromBrowser, type Child } from "../children/api";
import styles from "../progress/progress.module.css";
export default function ChildPanel({
  title,
  children,
}: {
  title: string;
  children: (child: Child) => ReactNode;
}) {
  const list = useQuery({ queryKey: ["children"], queryFn: fetchChildrenFromBrowser });
  const [picked, setPicked] = useState("");
  const players = list.data?.children ?? [];
  const child = players.find((c) => c.id === picked) ?? players.find((c) => c.active) ?? players[0];
  return (
    <section className={styles.card} aria-label={title}>
      <h2>{title}</h2>
      {child ? (
        <>
          <label className={styles.row}>
            Child
            <select value={child.id} onChange={(e) => setPicked(e.target.value)}>
              {players.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.displayName}
                </option>
              ))}
            </select>
          </label>
          <div key={child.id}>{children(child)}</div>
        </>
      ) : (
        <p>
          {list.error
            ? "Could not load players."
            : list.isPending
              ? "Loading…"
              : "Add a child to get started."}
        </p>
      )}
    </section>
  );
}
