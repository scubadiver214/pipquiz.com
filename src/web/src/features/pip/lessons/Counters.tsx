import { useState } from "react";
import type { Spec } from "./lessonSpec";
import styles from "./lesson.module.css";

export type Frame = {
  spec: Spec;
  step: number;
  final: boolean;
  practice: boolean;
};

function Apple() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 14q0-8 3-11" stroke="#7a4523" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M20 10Q17 2 9 3q2 9 11 7Z" fill="#70b855" stroke="#286833" strokeWidth="1.5" />
      <path
        d="M20 13C3 4 1 25 11 35q3 3 9 0 6 3 9 0C39 25 37 4 20 13Z"
        fill="#fa5951"
        stroke="#a83431"
        strokeWidth="2"
      />
      <path d="M11 23q0-6 5-6" stroke="#ffd2c5" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Balloon() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 27q4 5 0 7t0 5" fill="none" stroke="#5941ac" strokeWidth="1.8" />
      <ellipse cx="20" cy="15" rx="12" ry="13" fill="#ad8dff" stroke="#5941ac" strokeWidth="2" />
      <path d="M13 13q0-5 4-6" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 26l-4 6h8Z" fill="#5941ac" />
    </svg>
  );
}

const icons = { apple: <Apple />, balloon: <Balloon />, coin: "★", block: "" };

export function Counters({
  spec: {
    type,
    operands: [a, b],
  },
  step,
  final,
  practice,
}: Frame) {
  const [marked, setMarked] = useState<number[]>([]);
  const add = type === "addition";
  const subtract = type === "subtraction";
  const object =
    type === "blocks" ? "block" : practice && add ? "apple" : practice && subtract ? "balloon" : "coin";
  const total = add && step >= 2 ? a + b : subtract && final ? a - b : a;
  if (!total) return <strong>The tray is empty.</strong>;
  return (
    <div className={styles.row}>
      {Array.from({ length: total }, (_, i) => {
        const extra = add && i >= a;
        const remove = subtract && i >= a - b;
        const focus = step === 1 && (subtract ? remove : add || i === 0);
        const checked = marked.includes(i);
        const token = (
          <span
            aria-hidden="true"
            className={styles.token}
            data-object={object}
            data-marked={checked}
            data-focus={focus}
            data-motion={step === 2 && (extra ? "join" : remove ? "away" : undefined)}
            style={{ animationDelay: (extra ? i - a : remove ? i - a + b : 0) * 45 + "ms" }}
          >
            {checked ? "✓" : icons[object]}
          </span>
        );
        return final ? (
          <button
            key={i}
            type="button"
            className={styles.tap}
            aria-label={object === "apple" ? "Mark an apple" : "Mark a " + object}
            aria-pressed={checked}
            onClick={() => setMarked(checked ? marked.filter((n) => n !== i) : [...marked, i])}
          >
            {token}
          </button>
        ) : (
          <span key={i} role="img" aria-label={object} aria-hidden={remove && step === 2}>
            {token}
          </span>
        );
      })}
    </div>
  );
}
