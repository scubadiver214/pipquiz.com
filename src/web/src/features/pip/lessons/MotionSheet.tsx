"use client";

import { Component, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import PipArt from "../PipArt";
import { rest, ease, envelope, type Point } from "../pipRig";
import { mouthAt, useLessonClock, type Clock, type Lesson, type Run } from "./useLessonClock";
import styles from "./motion.module.css";

type Props = {
  lesson: Lesson;
  run: Run | null;
  reduced: boolean;
  sound: boolean;
  speed?: number;
  missing?: boolean;
  finish: () => void;
  scene: (clock: Clock) => ReactNode;
  target: (clock: Clock) => Point | "choice" | null;
  text: string;
  onTransport?: (action: string) => void;
  inline?: boolean;
};

// Failure of an optional demonstration must leave the board playable.
export class LessonBoundary extends Component<
  { children: ReactNode; release: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.release();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function entrance(t: number) {
  return ease(t, 0.23, 0.55) + 0.06 * envelope(t, 0.4, 0.55, 0.55, 0.67);
}

function Caption({ clock: { beat, clip, t } }: { clock: Clock }) {
  const text =
    clip?.text ??
    (
      {
        predict: "Did the angle change?",
        repeat: "Watch the opening as the blades stretch.",
        nod: "You noticed!",
        compare: "Same length. Compare the openings.",
        practice: "Your turn. Try the problem again.",
      } as Record<string, string>
    )[beat] ??
    "";
  const phrases = text.split(/(?<=[.!?]) /);
  const split = phrases[0].split(" ").length;
  const second = Number(clip?.words[split]?.[0] ?? 0);
  return (
    <div className={styles.caption}>
      <span className={styles.sr} role="status" aria-atomic="true">
        {text}
      </span>
      <span aria-hidden="true">
        {phrases[0]} <span style={{ visibility: t >= second ? "visible" : "hidden" }}>{phrases.slice(1).join(" ")}</span>
      </span>
    </div>
  );
}

export default function MotionSheet({
  lesson,
  run,
  finish,
  sound,
  reduced,
  speed = 1,
  missing = false,
  target,
  scene,
  text,
  onTransport,
  inline = false,
}: Props) {
  const clock = useLessonClock(lesson, run, finish, sound, speed, missing);
  const { beat, t, paused, clip, jump } = clock;
  const root = useRef<HTMLElement>(null);
  const active = !!run;
  const waiting = beat === "predict" || beat === "compare";
  const success = ["found", "A", "B"].includes(beat);
  const expanding = beat === "imagine" || beat === "look";
  const returning = beat === "fold";
  const rising = beat === "rise" || beat === "help";
  const tuck = beat === "tuck";
  const lift =
    !active || success || tuck || rising || beat === "notice"
      ? 0
      : returning
        ? 1 - ease(t, 0, 0.5)
        : expanding
          ? ease(t, 0, 0.5)
          : 1;
  const up = !active
    ? 0
    : rising
      ? entrance(t)
      : returning
        ? entrance(1.17 - t)
        : tuck
          ? 1 - ease(t, 0, 0.48)
          : success
            ? ease(t, 0, 0.32)
            : 1;
  const travel = reduced ? Number(up > 0.5) : up;
  const height = reduced ? Number(lift > 0.5) : lift;
  const point = target(reduced ? { ...clock, t: 3 } : clock);
  // Convert diagram units to the actor's SVG space only when the layout changes.
  const [matrix, setMatrix] = useState<DOMMatrix | null>(null);
  const [choice, setChoice] = useState<Point | null>(null);
  const settled = height === 1;
  useLayoutEffect(() => {
    if (!active) return;
    const panel = root.current!;
    const actor = panel.querySelector("svg")!;
    const diagram = panel.querySelector<SVGSVGElement>('[role="img"]');
    const card = panel.closest("section")?.querySelector("[data-retry]");
    const observer = new ResizeObserver(() => {
      const inverse = actor.getScreenCTM()?.inverse();
      if (!inverse) return;
      if (settled && diagram?.getScreenCTM) {
        const screen = diagram.getScreenCTM();
        if (screen) setMatrix(inverse.multiply(screen));
      } else if (card) {
        const rect = card.getBoundingClientRect();
        setChoice(new DOMPoint(rect.x + rect.width / 2, rect.y + rect.height / 2).matrixTransform(inverse));
      }
    });
    observer.observe(actor);
    if (diagram) observer.observe(diagram);
    return () => observer.disconnect();
  }, [active, settled, beat]);
  const aim =
    point === "choice" ? choice : point && matrix && new DOMPoint(point.x, point.y).matrixTransform(matrix);
  const glance = rising && !reduced ? ease(t, 0, 0.13) : 1;
  const dx = (aim?.x ?? 250) - 250;
  const dy = (aim?.y ?? 183) - 183;
  const scale = Math.max(1, Math.hypot(dx, dy));
  const reach = aim && height === 1 && !waiting ? (reduced ? 1 : ease(t, 0.12, 0.34)) : 0;
  const gesture = {
    ...rest,
    aim: aim ?? rest.aim,
    reach,
    look: { x: ((9 * dx) / scale) * glance, y: ((9 * dy) / scale) * glance },
    blink: !reduced && expanding ? envelope(t, 0.19, 0.26, 0.28, 0.35) : 0,
  };
  // Trace the successful card using the same clock as the spoken label.
  const trace = clip?.markers.trace;
  useLayoutEffect(() => {
    if (trace === undefined || reduced) return;
    const path = root.current?.closest("section")?.querySelector<SVGPathElement>("[data-trace]");
    if (path) path.style.strokeDashoffset = String(1 - ease(t, trace, trace + 0.7));
  }, [trace, reduced, t]);
  const nodAt = clip?.markers.nod ?? 0.25;
  const nod = success || beat === "nod" ? envelope(t - nodAt, -0.1, 0.07, 0.09, 0.29) : 0;
  const tilt = beat === "rise" ? 5 * envelope(t, 0, 0.13, 0.28, 0.6) : 0;
  const dip = rising ? 4 * envelope(t, 0.15, 0.23, 0.23, 0.31) : 0;
  const speaking = !paused && !reduced && clip && t < clip.speech;
  const glint = expanding && !reduced && t > 0.48 && t < 0.6;
  const lower = !height;
  useLayoutEffect(() => {
    if (!active) return;
    const panel = root.current!;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [active, waiting]);
  useLayoutEffect(() => {
    if (height === 1) root.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [height]);

  function close(action: string) {
    onTransport?.(action);
    finish();
  }
  return (
    <aside
      ref={root}
      tabIndex={active ? -1 : undefined}
      data-motion={beat}
      data-inline={inline || undefined}
      data-active={active}
      data-peek={travel < 0.85}
      data-snapshot={paused && travel < 0.85}
      data-expanded={!lower && !returning}
      data-reduced={reduced}
      aria-label="Pip’s lesson"
      aria-hidden={!active}
      className={styles.sheet}
      style={{ "--lift": height, "--up": travel } as CSSProperties}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close("dismiss");
        }
      }}
    >
      <div className={styles.paper} />
      <div className={styles.content}>
        <div className={styles.top}>
          <div
            className={styles.window}
            style={{ clipPath: `inset(${(1 - travel) * 27}% 0 ${(1 - travel) * 43}% 0)` }}
          >
            <div
              className={styles.actor}
              style={{
                transform: reduced
                  ? undefined
                  : `translateY(${dip + nod * 6}px) rotate(${tilt + nod * 4}deg)`,
              }}
            >
              <PipArt
                state="idle"
                pose={gesture}
                reduced={reduced}
                mouth={
                  speaking
                    ? mouthAt(clip, t)
                    : success || beat === "nod"
                      ? "smile"
                      : active
                        ? "closed"
                        : "rest"
                }
                brow={rising || waiting ? "left" : success ? "both" : undefined}
                eraserLag={rising && !reduced ? 34 * (up - entrance(t - 0.06)) : 0}
              />
              {glint && (
                <span className={styles.glint} aria-hidden>
                  ✦
                </span>
              )}
            </div>
          </div>
          <Caption clock={clock} />
        </div>
        {!lower && (
          <div className={styles.scene} data-still={reduced} style={{ opacity: height }}>
            {scene(clock)}
          </div>
        )}
        {active && !lower && (
          <details className={styles.explanation}>
            <summary>Read explanation</summary>
            {text}
          </details>
        )}
      </div>
      {active && (travel >= 0.85 || paused) && (
        <div className={styles.transport}>
          {!sound && <small>Pip narration is off for this player.</small>}
          {clock.failed && <small role="status">Sound unavailable. Follow the words.</small>}
          <div className={styles.buttons}>
            {clock.timed && <button onClick={clock.pause}>{paused ? "Resume" : "Pause"}</button>}
            {sound && <button onClick={clock.toggleSound}>{clock.audible ? "Mute" : "Sound on"}</button>}
            {(clip || beat === "predict") && (
              <button
                onClick={() => {
                  onTransport?.("line");
                  jump(beat === "predict" ? "stretch" : beat);
                }}
              >
                Replay line
              </button>
            )}
            {!success && !tuck && beat !== "compare" && (
              <button
                onClick={() => {
                  onTransport?.("replay");
                  jump(run?.beat === "help" || run?.beat === "compare" ? "help" : lesson.start);
                }}
              >
                Replay lesson
              </button>
            )}
            <button onClick={() => close("skip")}>Skip</button>
            <button aria-label="Dismiss" onClick={() => close("dismiss")}>
              ×
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
