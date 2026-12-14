import { useLayoutEffect, useRef, useState } from "react";
import type { Spec } from "./lessonSpec";
import ReadAloud from "./ReadAloud";
import styles from "./lesson.module.css";

const labels = {
  count: "Count a coin",
  counted: "Counted coin",
  take: "Take away a coin",
  gone: "Coin taken away",
  wait: "Coin to keep",
};

// Each coin keeps its place until reset. A tap can only affect that coin once.
// The game owns the answer. No running total, score or submitted choice goes here.
export function coinWalkthrough({ type, operands: [start, change] }: Spec, tapped: readonly number[]) {
  const adding = type === "addition" && tapped.length >= start;
  const removing = type === "subtraction" && tapped.length < change;
  const slots = adding ? start + change : start;
  const coins = Array.from({ length: slots }, (_, index): keyof typeof labels => {
    const take = type === "subtraction" && index >= start - change;
    if (tapped.includes(index)) return take ? "gone" : "counted";
    if (take) return "take";
    return removing ? "wait" : "count";
  });

  let line = "Tap each coin as you count aloud.";
  if (tapped.length === slots) line = "You checked every coin! Choose your answer in the game.";
  else if (removing) line = "Tap the coins with rings to take them away.";
  else if (type === "subtraction") line = "Now tap and count the coins you kept.";
  else if (adding) line = "Keep counting as you tap the new coins.";
  else if (type === "addition") line = "Tap and count the first group of coins.";
  return { coins, line };
}

export default function GuidedCoins({
  spec,
  reduced,
  narration,
  focusFirstCoin = false,
}: {
  spec: Spec;
  reduced: boolean;
  narration: boolean;
  focusFirstCoin?: boolean;
}) {
  const [tapped, setTapped] = useState<number[]>([]);
  const { coins, line } = coinWalkthrough(spec, tapped);
  const tray = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLDivElement>(null);
  const keyboard = useRef(focusFirstCoin);

  // A coin becomes disabled after it is used. Keep keyboard users in the tray,
  // including when subtraction moves from the end of the row back to the start.
  useLayoutEffect(() => {
    if (!keyboard.current) return;
    keyboard.current = false;
    (tray.current?.querySelector<HTMLButtonElement>("button:enabled") ?? prompt.current)?.focus();
  }, [tapped]);

  return (
    <div
      role="group"
      aria-label="Pip’s lesson"
      className={styles.lesson}
      data-lesson={spec.type}
      data-guided="true"
      data-still={reduced}
    >
      <div role="status" ref={prompt} tabIndex={-1} className={styles.line}>
        {line}
      </div>
      <div ref={tray} className={styles.tray} data-pip-point={!tapped.length ? "lesson" : undefined}>
        {coins.map((coin, index) => (
          <button
            key={index}
            type="button"
            className={styles.tap}
            aria-label={labels[coin]}
            disabled={coin !== "count" && coin !== "take"}
            onClick={(event) => {
              keyboard.current = event.detail === 0;
              setTapped((seen) => (seen.includes(index) ? seen : [...seen, index]));
            }}
          >
            <span
              className={styles.token}
              aria-hidden="true"
              data-object="coin"
              data-marked={coin === "counted"}
              data-focus={coin === "take"}
              data-gone={coin === "gone"}
              data-motion={index >= spec.operands[0] && coin === "count" ? "join" : undefined}
            >
              {coin === "gone" ? "−" : coin === "counted" ? "✓" : "★"}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          disabled={!tapped.length}
          onClick={(event) => {
            keyboard.current = event.detail === 0;
            setTapped([]);
          }}
        >
          Start over
        </button>
        {narration && <ReadAloud key={line} text={line} label="Listen" />}
      </div>
    </div>
  );
}
