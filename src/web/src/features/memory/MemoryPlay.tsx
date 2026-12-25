"use client";
import { useEffect, useState } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Game, type BoardProps } from "../play/Game";
import type { GameProps } from "../play/ActivityPage";
import ui from "../play/activities.module.css";

const colors = { red: "#d63a51", yellow: "#ffd23f", green: "#46b985", blue: "#3db7ff" };
type Token = keyof typeof colors;
type Pattern = { sequence: Token[] };
function Flower({ token }: { token: Token }) {
  return (
    <span className={ui.flower}>
      <i style={{ backgroundColor: colors[token] }} />
      {token}
    </span>
  );
}
function Garden({ config: { sequence }, busy, send, calm }: BoardProps<Pattern> & { calm: boolean }) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const [step, setStep] = useState(0);
  const [taps, setTaps] = useState<Token[]>([]);
  const still = calm || reduced;
  useEffect(() => {
    if (still || step >= sequence.length || busy) return;
    const timer = setTimeout(() => setStep((s) => s + 1), 600);
    return () => clearTimeout(timer);
  }, [step, sequence.length, still, busy]);
  if (step < sequence.length)
    return (
      <>
        <div className={ui.flowers} role="status">
          {(still ? sequence : [sequence[step]]).map((token, i) => (
            <Flower key={i} token={token} />
          ))}
        </div>
        {still && (
          <button disabled={busy} onClick={() => setStep(sequence.length)}>
            Ready
          </button>
        )}
      </>
    );
  return (
    <>
      <p role="status">
        {taps.length ? taps.join(" → ") : "Your turn"} · {taps.length} of {sequence.length}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setTaps([]);
          setStep(0);
        }}
      >
        Watch again
      </button>
      <div className={ui.flowers}>
        {(Object.keys(colors) as Token[]).map((token) => (
          <button
            key={token}
            disabled={busy}
            onClick={() => {
              const next = [...taps, token];
              setTaps(next);
              if (next.length === sequence.length) send({ sequence: next });
            }}
          >
            <Flower token={token} />
          </button>
        ))}
      </div>
    </>
  );
}
export default function MemoryPlay(props: GameProps) {
  return <Game<Pattern> {...props}>{(board) => <Garden {...board} calm={props.child.calmMode} />}</Game>;
}
