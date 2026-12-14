"use client";

import { useEffect, useState } from "react";
import { lessonSteps, parseLesson, type Spec } from "./lessonSpec";
import ReadAloud from "./ReadAloud";
import Diagram from "./Diagram";
import GuidedCoins from "./GuidedCoins";
import styles from "./lesson.module.css";

type Props = {
  spec: unknown;
  reduced: boolean;
  narration: boolean;
  practice?: boolean;
  guided?: boolean;
  focusFirstCoin?: boolean;
};

export default function Lesson({ spec: input, guided, ...props }: Props) {
  const spec = parseLesson(input);
  if (!spec) return null;
  if (guided && !props.practice && ["counting", "addition", "subtraction"].includes(spec.type)) {
    return <GuidedCoins key={JSON.stringify(spec)} spec={spec} {...props} />;
  }
  return (
    <Player
      key={JSON.stringify(spec) + String(props.practice) + String(props.reduced)}
      {...props}
      spec={spec}
    />
  );
}

function Player({ spec, narration, reduced, practice = false }: Omit<Props, "spec"> & { spec: Spec }) {
  const steps = lessonSteps(spec, practice);
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"play" | "pause" | "step">(reduced ? "step" : "play");
  const playing = mode === "play";
  const [speed, setSpeed] = useState(1);
  const final = step === steps.length - 1;
  const line = steps[step];

  useEffect(() => {
    if (!playing || final) return;
    const timer = setTimeout(() => setStep(step + 1), 3400 / speed);
    return () => clearTimeout(timer);
  }, [playing, final, step, speed]);

  function go(index: number, autoplay = false) {
    setMode(autoplay ? "play" : "step");
    setStep(index);
  }

  return (
    <div
      role="group"
      aria-label="Pip’s lesson"
      className={styles.lesson}
      data-lesson={spec.type}
      data-still={reduced}
      data-speed={speed}
    >
      <div className={styles.page} aria-hidden="true">
        {steps.map((_, i) => (
          <i key={i} data-done={i <= step} />
        ))}
      </div>
      <div role="status" className={styles.line}>
        {line}
      </div>
      <div
        data-pip-point={step === 0 && playing ? "lesson" : undefined}
        className={styles.tray}
        key={step}
        data-paused={mode === "pause"}
      >
        <Diagram spec={spec} step={step} final={final} practice={practice} />
      </div>
      <div className={styles.controls}>
        <button type="button" aria-label="Previous step" disabled={!step} onClick={() => go(step - 1)}>
          ←
        </button>
        {final ? (
          <button type="button" onClick={() => go(0, !reduced)}>
            Replay
          </button>
        ) : (
          <button type="button" onClick={() => setMode(playing ? "pause" : "play")}>
            {playing ? "Pause" : "Play"}
          </button>
        )}
        <button type="button" aria-label="Next step" disabled={final} onClick={() => go(step + 1)}>
          →
        </button>
        <label>
          Speed
          <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            <option value={0.7}>Slow</option>
            <option value={1}>Normal</option>
            <option value={1.5}>Fast</option>
          </select>
        </label>
        {narration && <ReadAloud key={line} text={line} label="Listen" onRead={() => setMode("step")} />}
      </div>
    </div>
  );
}
