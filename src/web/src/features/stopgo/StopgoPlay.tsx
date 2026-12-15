"use client";
import { useEffect, useEffectEvent } from "react";
import type { GameProps } from "../play/ActivityPage";
import { Game, type BoardProps } from "../play/Game";
import ui from "../play/activities.module.css";
type Signal = { pictures: { shape: string; word: string }[]; instruction: string; ageBand: string };
function click() {
  if (!window.AudioContext) return;
  const audio = new AudioContext(),
    note = audio.createOscillator(),
    volume = audio.createGain();
  note.connect(volume);
  volume.connect(audio.destination);
  volume.gain.value = 0.055;
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.08);
  note.onended = () => void audio.close();
  note.start();
  note.stop(audio.currentTime + 0.09);
}
function SignalBoard({
  config: { pictures, instruction, ageBand },
  busy,
  send,
  sound,
}: BoardProps<Signal> & { sound: boolean }) {
  const holdMs = instruction.startsWith("Wait") ? (ageBand === "sprout" ? 700 : 1000) : 0;
  const wait = useEffectEvent(() => send({ action: "wait" }));
  useEffect(() => {
    if (busy || !holdMs) return;
    const timer = setTimeout(() => wait(), holdMs);
    return () => clearTimeout(timer);
  }, [holdMs, busy]);
  return (
    <div className={ui.signals}>
      {pictures.map(({ shape, word }) => (
        <button
          key={shape}
          aria-label={shape === word ? word : `${shape} shape, word ${word}`}
          disabled={busy}
          onClick={() => {
            if (sound) click();
            send({ action: "tap", target: instruction.startsWith("Tap the shape") ? shape : word });
          }}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {shape === "heart" ? (
              <path d="M50 91C-44 19 24 -12 50 23C76 -12 144 19 50 91" fill="#ff897c" />
            ) : shape === "circle" ? (
              <circle cx="50" cy="50" r="45" fill="#77dbc7" />
            ) : (
              <path d="M50 3L64 32L98 38L73 62L80 96L50 80L20 96L27 62L2 38L36 32Z" fill="#ffd23f" />
            )}
            <text x="50" y="55" textAnchor="middle" fontSize="15" fill="#181639">
              {word}
            </text>
          </svg>
        </button>
      ))}
    </div>
  );
}
export default function StopgoPlay(props: GameProps) {
  return (
    <Game<Signal> {...props}>{(board) => <SignalBoard {...board} sound={props.child.soundOn} />}</Game>
  );
}
