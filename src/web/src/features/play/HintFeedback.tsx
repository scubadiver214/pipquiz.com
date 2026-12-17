"use client";

import { useRef, useState } from "react";
import styles from "./hintFeedback.module.css";

export type HintLocation = {
  activity: string;
  surface: "game" | "coach";
  encounter: string;
  clue?: string;
};

type Receipt = { id: string; helpful: boolean | null };

export default function HintFeedback({ location, hint }: { location: HintLocation; hint: string }) {
  const clue = location.clue ?? hint;
  const key = JSON.stringify(["pq-hint-vote", location.activity, location.surface, location.encounter, clue]);
  return <Vote key={key} storageKey={key} location={location} clue={clue} />;
}

function Vote({ storageKey, location, clue }: { storageKey: string; location: HintLocation; clue: string }) {
  const [initial] = useState<Receipt | null>(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (stored && typeof stored.id === "string" && [true, false, null].includes(stored.helpful)) return stored;
    } catch { /* Storage can be unavailable in private browsing. */ }
    return null;
  });
  const receipt = useRef(initial);
  const busy = useRef(false);
  const [selected, setSelected] = useState<boolean | null>(initial?.helpful ?? null);
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");

  function remember(value: Receipt) {
    receipt.current = value;
    try { sessionStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Keep the in-memory receipt. */ }
  }

  async function vote(helpful: boolean) {
    if (busy.current || (selected === helpful && status !== "error")) return;
    busy.current = true;
    setStatus("saving");
    try {
      const current = receipt.current ?? { id: crypto.randomUUID(), helpful: null };
      remember(current);
      const response = await fetch("/api/hint-feedback/" + current.id, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity: location.activity, surface: location.surface, clue, helpful }),
      });
      if (!response.ok) throw new Error();
      remember({ ...current, helpful });
      setSelected(helpful);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      busy.current = false;
    }
  }

  return <div className={styles.feedback} role="group" aria-label="Was this hint helpful?">
    <span>Did this hint help?</span>
    {[true, false].map(helpful => <button key={String(helpful)} type="button"
      aria-label={helpful ? "Helpful hint" : "Unhelpful hint"} aria-pressed={selected === helpful}
      disabled={status === "saving"} onClick={() => void vote(helpful)}>
      <span aria-hidden="true">{helpful ? "👍" : "👎"}</span>
    </button>)}
    <small role="status">{status === "error" ? "Couldn’t save. Tap to try again." :
      status === "saving" ? "Saving…" : selected !== null ? "Thanks for letting Pip know!" : ""}</small>
  </div>;
}
