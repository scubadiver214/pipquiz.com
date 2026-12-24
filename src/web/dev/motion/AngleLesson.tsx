import { useLayoutEffect, useRef, useState } from "react";
import PlayCard from "@/features/play/PlayCard";
import { createGameEvents } from "@/features/pip/gameEvents";
import { useReducedMotion } from "@/features/pip/useReducedMotion";
import MotionSheet, { LessonBoundary } from "@/features/pip/lessons/MotionSheet";
import Scissors, { angleLesson, drawing, Rays } from "@/features/pip/lessons/Scissors";
import { pairs, pivot, scissors, wider, type Angle } from "@/features/pip/lessons/angles";
import type { Clock, Run } from "@/features/pip/lessons/useLessonClock";
import styles from "./preview.module.css";

const child = {
  id: "local",
  ageBand: "sprout",
  displayName: "Preview",
  active: true,
  calmMode: false,
  soundOn: true,
} as const;
const item = {
  id: "angles",
  renderer: "choose-one",
  prompt: "Which angle opens wider?",
  hint: "",
  config: {},
};
const snapshots: Record<string, Run | null> = {
  Peek: null,
  Reaction: { beat: "rise", offset: 0.18 },
  Expanded: { beat: "imagine", offset: 0.55 },
  Stretch: { beat: "stretch", offset: 1.5 },
  Prediction: { beat: "predict" },
  Rotation: { beat: "open", offset: 1.28 },
  Return: { beat: "fold", offset: 0.98 },
};

function target({ beat, t, clip }: Clock) {
  if (beat === "rise" || (beat === "notice" && t < clip.markers.learner - 0.12)) return "choice" as const;
  if (beat === "imagine" || beat === "opening") return pivot;
  if ((beat === "stretch" && t < clip.markers.ask - 0.12) || ["repeat", "same", "open"].includes(beat)) {
    const { extension, rotation } = drawing(beat, t + 0.12);
    return scissors(extension, rotation).blades[1].tip;
  }
  return null;
}

export default function AngleLesson() {
  const [game] = useState(() => {
    const channel = createGameEvents("angles");
    channel.start(item);
    return channel;
  });
  const [follow, setFollow] = useState(false);
  const [wrong, setWrong] = useState("");
  const [solved, setSolved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [half, setHalf] = useState(false);
  const [silent, setSilent] = useState(false);
  const [missing, setMissing] = useState(false);
  const [watched, setWatched] = useState(false);
  const [error, setError] = useState("");
  const previous = useRef<HTMLButtonElement | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const pair = pairs[follow ? 1 : 0];
  const answer = wider(pair);
  const { misses, attempts } = game.snapshot();
  const success = run && ["found", "A", "B"].includes(run.beat);
  useLayoutEffect(() => {
    if (!run && previous.current) {
      const button = previous.current;
      previous.current = null;
      if (button.isConnected && !button.disabled) button.focus();
      else
        board.current
          ?.closest("section")
          ?.querySelector<HTMLButtonElement>("[data-next], [data-game-board] button:enabled")
          ?.focus();
    }
  }, [run]);

  function choose(angle: Angle, button: HTMLButtonElement) {
    if (run || solved) return;
    previous.current = button;
    const correct = angle.label === answer;
    game.submit();
    game.answer(correct);
    setWrong(correct ? "" : angle.label);
    if (correct) {
      setSolved(true);
      setRun({ beat: attempts ? answer : "found" });
    } else if (misses === 0 && !follow) setRun({ beat: "rise" });
    else if (misses < 2) setRun({ beat: "compare" });
  }
  function reset(second: boolean) {
    game.present(item);
    setFollow(second);
    setWrong("");
    setRun(null);
    setSolved(false);
    setPaused(false);
    setWatched(false);
    setError("");
  }
  function scene(clock: Clock) {
    const { beat, jump } = clock;
    if (beat === "compare")
      return (
        <>
          <div
            className={styles.compare}
            role="img"
            aria-label="Both angles with equal length lines on the same baseline"
          >
            {pair.map((a) => (
              <div key={a.label}>
                <Rays angle={a} equal />
                {a.label}
              </div>
            ))}
          </div>
          <div className={styles.choices}>
            {!watched && (
              <button
                onClick={() => {
                  setWatched(true);
                  jump("imagine");
                }}
              >
                Watch it again
              </button>
            )}
            <button onClick={() => setRun(null)}>I’ll try</button>
          </div>
        </>
      );
    return (
      <>
        <Scissors clock={clock} reduced={reduced} />
        {beat === "predict" && (
          <div className={styles.choices}>
            <button onClick={() => jump("repeat")}>Yes</button>
            <button onClick={() => jump("nod")}>No</button>
            <button onClick={() => jump("same")}>Show me</button>
          </div>
        )}
      </>
    );
  }
  const message =
    error ||
    (solved
      ? follow
        ? "You did it!"
        : "Ready for a new pair?"
      : wrong
        ? "Take another look and try again."
        : "");
  const play = {
    item,
    game,
    paused,
    setPaused,
    stars: null,
    message,
    error: "",
    busy: false,
    motionControl: () => {},
    celebrating: false,
    finishCelebration: () => {},
    feedback: "idle" as const,
    turn: attempts,
    restart: () => reset(false),
    retry: () => {},
    hint: async () => false,
    attempt: async () => false,
  };
  return (
    <>
      <PlayCard
        title="Angles"
        play={play}
        child={child}
        held={!!run}
        side={
          paused ? (
            false
          ) : (
            <LessonBoundary
              release={() => {
                setRun(null);
                setError("Try again or start over.");
              }}
            >
              <MotionSheet
                lesson={angleLesson}
                run={run}
                finish={() => setRun(null)}
                reduced={reduced}
                sound={!silent}
                missing={missing}
                speed={half ? 0.5 : 1}
                scene={scene}
                target={target}
                text="An angle is the opening between two lines. Stretching the lines keeps the opening the same. Turning one line away from the other makes the opening wider."
                onTransport={(action) => console.info("Motion preview", action)}
              />
            </LessonBoundary>
          )
        }
        controls={
          solved ? (
            <>
              <button
                onClick={(e) => {
                  previous.current = e.currentTarget;
                  setRun({ beat: "help" });
                }}
              >
                Show me why
              </button>
              <button data-next onClick={() => reset(!follow)}>
                {follow ? "Play again" : "Next pair"}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={(e) => {
                  previous.current = e.currentTarget;
                  setRun({ beat: "help" });
                }}
              >
                Hint me
              </button>
              <button onClick={() => setPaused(true)}>Break</button>
            </>
          )
        }
      >
        <div ref={board} className={styles.answers} data-game-board>
          {pair.map((a) => (
            <button
              key={a.label}
              aria-label={a.label}
              aria-description={wrong === a.label ? "Try again" : undefined}
              disabled={solved}
              data-retry={wrong === a.label || undefined}
              data-wrong={wrong === a.label}
              onClick={(e) => choose(a, e.currentTarget)}
            >
              <Rays angle={a} trace={!!success && a.label === answer && !reduced} />
              <strong>{a.label}</strong>
              {wrong === a.label && <span>↻ Try again</span>}
            </button>
          ))}
        </div>
      </PlayCard>
      <details className={styles.tools}>
        <summary>Review animation</summary>
        <div>
          {Object.entries(snapshots).map(([label, frame]) => (
            <button
              key={label}
              onClick={() => {
                reset(false);
                if (frame) {
                  setWrong("A");
                  setRun({ ...frame, paused: true });
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div>
          <label>
            <input type="checkbox" checked={half} onChange={() => setHalf(!half)} /> Half speed
          </label>
          <label>
            <input type="checkbox" checked={silent} onChange={() => setSilent(!silent)} /> Muted
          </label>
          <label>
            <input type="checkbox" checked={missing} onChange={() => setMissing(!missing)} /> Missing audio
          </label>
        </div>
      </details>
    </>
  );
}
