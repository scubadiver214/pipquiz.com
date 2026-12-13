"use client";
import { useState, useEffect, useEffectEvent } from "react";
import { advance } from "./typewriter";
import { pipConfig } from "./pipConfig";
import styles from "./bubble.module.css";

export default function PipLine({
  text,
  reduced,
  waiting = false,
  speed = pipConfig.typing,
  onFinish,
}: {
  text: string;
  reduced: boolean;
  waiting?: boolean;
  speed?: number;
  onFinish?: () => void;
}) {
  const [shown, setShown] = useState("");
  const value = reduced || speed === 0 ? text : shown;
  const done = value === text;
  const finished = useEffectEvent(() => onFinish?.());
  useEffect(() => {
    if (done) {
      finished();
      return;
    }
    if (waiting) return;
    const timer = setTimeout(() => setShown(advance(text, Array.from(shown).length)), speed);
    return () => clearTimeout(timer);
  }, [done, shown, text, speed, waiting]);
  return (
    <>
      <p onClick={() => setShown(text)} aria-hidden="true" className={styles.line}>
        {value}
      </p>
      <span aria-live="polite" aria-atomic="true" className={styles.sr}>
        {done ? text : ""}
      </span>
      {!done && (
        <button type="button" data-skip onClick={() => setShown(text)}>
          Skip
        </button>
      )}
    </>
  );
}
