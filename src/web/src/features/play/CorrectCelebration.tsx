"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import PipArt from "../pip/PipArt";
import { preferences } from "../pip/pipApi";
import { gesture } from "../pip/pipRig";
import { useReducedMotion } from "../pip/useReducedMotion";
import styles from "./celebration.module.css";
import type { CelebrationSound } from "./useCelebrationSound";

const positions = ["center", "left", "right"] as const;
const positionKey = "pipquiz.celebration.position";
let nextPosition: (typeof positions)[number] = "center";

function readPosition() {
  try {
    const saved = sessionStorage.getItem(positionKey);
    return positions.find((position) => position === saved) ?? nextPosition;
  } catch {
    return nextPosition;
  }
}

const palette = ["#ffb52b", "#ec6198", "#8d5bd7", "#38bcac", "#309be8", "#ff7c42"];
const pieces = Array.from({ length: 54 }, (_, index) => ({
  left: `${7 + (index * 37 + 3) % 86}%`,
  background: palette[index % palette.length],
  width: `${7 + (index % 5) * 2}px`,
  height: `${9 + (index % 4) * 3}px`,
  borderRadius: index % 3 === 0 ? "50%" : "2px",
  "--delay": `${(index % 9) * 60}ms`,
  "--fall": `${1500 + (index % 7) * 65}ms`,
  "--drift": `clamp(-2vw, ${((index * 13) % 101) - 50}px, 2vw)`,
  "--spin": `${index % 2 === 0 ? 540 : -540}deg`,
}) as CSSProperties);

export default function CorrectCelebration({
  playerId, calm = false, finish, playSound,
}: {
  playerId?: string;
  calm?: boolean;
  finish: () => void;
  playSound: CelebrationSound;
}) {
  const { data: prefs } = useQuery(preferences(playerId ?? ""));
  const reduced = useReducedMotion();
  const pip = prefs?.enabled !== false && prefs?.achievementCelebrations !== false;
  const still = calm || reduced || prefs?.animations === "reduced" || !pip;
  const audible = pip && (!playerId || prefs?.sound === true);
  const [position] = useState(readPosition);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const completion = useRef(finish);
  useLayoutEffect(() => { completion.current = finish; }, [finish]);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // Advance from this celebration's fixed position, even if React replays the effect.
    nextPosition = positions[(positions.indexOf(position) + 1) % positions.length];
    try { sessionStorage.setItem(positionKey, nextPosition); } catch { /* Keep rotating in memory. */ }
    const timer = window.setTimeout(() => completion.current(), 2400);
    return () => {
      window.clearTimeout(timer);
      element.close();
    };
  }, [position]);
  useEffect(() => {
    if (!audible) return;
    const controller = new AbortController();
    // Wait for the committed dialog, including React's development effect replay.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void playSound(controller.signal);
    });
    function hide() { if (document.hidden) controller.abort(); }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      controller.abort();
    };
  }, [audible, playSound]);

  return (
    <dialog
      ref={dialog}
      className={styles.screen}
      aria-labelledby={heading}
      data-correct-celebration=""
      data-position={pip ? position : "center"}
      data-still={still}
      onCancel={(event) => { event.preventDefault(); completion.current(); }}
    >
      {!still && <div className={styles.confetti} aria-hidden="true">
        {pieces.map((style, index) => <i key={index} style={style} />)}
      </div>}
      <div className={styles.card}>
        <div className={styles.message}>
          <h2 id={heading}>Congratulations!</h2>
          <p>You got it right!</p>
        </div>
        {pip && <div className={styles.pip} data-celebration-pip="" role="img" aria-label="Pip gives you a big thumbs up">
          <PipArt pose={gesture(0.42, undefined, position === "right" ? -1 : 1)} state="idle" mouth="smile" brow="both" reduced={still} />
        </div>}
        <button type="button" className={styles.continue} onClick={() => completion.current()}>Continue</button>
      </div>
    </dialog>
  );
}
