"use client";

import { useState, useSyncExternalStore } from "react";
import styles from "./site.module.css";

const subscribe = () => () => {};
const server = () => false;

export default function VisitOffer({ id, first }: { id: string; first: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const visible = useSyncExternalStore(subscribe, () => {
    try { return sessionStorage.getItem("watch-skipped") !== id; }
    catch { return true; }
  }, server);
  function skip() {
    try { sessionStorage.setItem("watch-skipped", id); } catch { /* Storage is optional. */ }
    setDismissed(true);
  }
  if (dismissed || !visible) return null;
  return <aside className={styles.offer}>
    <strong>Ready for {first ? "your first" : "another"} Star Watch?</strong>
    <div className={styles.row}>
      <a href="/star-watch" onClick={skip} className={styles.primary}>Try Star Watch</a>
      <button onClick={skip}>Maybe later</button>
    </div>
  </aside>;
}
