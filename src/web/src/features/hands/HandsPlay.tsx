"use client";
import { useEffect, useState } from "react";
import { Game, type BoardProps } from "../play/Game";
import type { GameProps } from "../play/ActivityPage";
import ui from "../play/activities.module.css";
type Pattern = { pattern: string[] };
function Sides({ config: { pattern }, send, busy }: BoardProps<Pattern>) {
  const [taps, setTaps] = useState<string[]>([]);
  function tap(side: string) {
    if (busy) return;
    const next = [...taps, side];
    setTaps(next);
    if (next.length === pattern.length) send({ taps: next });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (["1", "a"].includes(e.key.toLowerCase())) tap("left");
      if (["2", "l"].includes(e.key.toLowerCase())) tap("right");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <>
      <p>{pattern.join(" → ")}</p>
      <div className={ui.hands}>
        <button disabled={busy} onClick={() => tap("left")}>
          Left
          <br />1 or A
        </button>
        <button disabled={busy} onClick={() => tap("right")}>
          Right
          <br />2 or L
        </button>
      </div>
      <p role="status">{taps.join(" → ") || "Your turn"}</p>
    </>
  );
}
export default function HandsPlay(props: GameProps) {
  return <Game<Pattern> {...props}>{(board) => <Sides {...board} />}</Game>;
}
