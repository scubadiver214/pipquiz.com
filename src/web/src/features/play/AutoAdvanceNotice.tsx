"use client";

import { useEffect, useEffectEvent, useState } from "react";
import styles from "./play.module.css";

const resultsDelay = 4000;

// Mount only on a completed level with a next level available. Give the
// player time to read the result and defer to any manual choice they make.
export default function AutoAdvanceNotice({ label, advance }: {
  label: string;
  advance: () => void;
}) {
  const [automatic, setAutomatic] = useState(true);
  const proceed = useEffectEvent(advance);

  useEffect(() => {
    if (!automatic) return;
    let timer: number | undefined;
    function cancel() {
      window.clearTimeout(timer);
      setAutomatic(false);
    }
    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden) {
        timer = window.setTimeout(() => {
          cancel();
          proceed();
        }, resultsDelay);
      }
    }
    function manualChoice(event: MouseEvent) {
      if (event.target instanceof Element && event.target.closest("a[href], button:not(:disabled)")) cancel();
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("click", manualChoice, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("click", manualChoice, true);
    };
  }, [automatic]);

  return automatic ? <p className={styles.advanceNotice} role="status">{label} starts automatically in a moment.</p> : null;
}
