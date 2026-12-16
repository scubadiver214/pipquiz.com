"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { pipConfig } from "./pipConfig";
import { pipState, type PipState } from "./pipState";
import { envelope, gesture, rest } from "./pipRig";
import type { Guide } from "./guidance";
import { usePointing } from "./usePointing";
import { useNori } from "../../components/nori/DesignContext";
import PipArt from "./PipArt";
import styles from "./avatar.module.css";

export type { PipState };
type Props = { state: PipState; size: number; reduced: boolean; guide?: Guide; wave?: boolean };

function useExpression(state: PipState, wave: boolean) {
  const [pose, setPose] = useState(rest);
  useEffect(() => {
    const scratch = state === "thinking";
    if (!wave && !scratch && !["encouraging", "celebrating", "excited", "curious"].includes(state)) return;
    let raf = 0;
    const start = performance.now();
    const duration = wave
      ? pipConfig.motion.gesture
      : scratch
        ? 1250
        : state === "curious"
          ? pipConfig.motion.greet
          : 900;
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      if (progress === 1) return setPose(rest);
      const moving = gesture(progress);
      if (scratch) {
        const up = envelope(progress, 0, 0.3, 0.75, 1);
        setPose({ ...rest, bend: 0.28 * up, scratch: up * (1 + 0.05 * Math.sin(progress * 34)) });
      } else {
        setPose(wave ? { ...moving, lift: moving.lift * (1 + 0.13 * Math.sin(progress * 17)) } : moving);
      }
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setPose(rest);
    };
  }, [state, wave]);
  return pose;
}

export default function PipAvatar({ state, size, reduced, guide, wave }: Props) {
  const nori = useNori();
  const anchor = useRef<HTMLSpanElement>(null);
  // Keep the same rig when expressions change. Only its outer animation
  // can settle a one-shot pose, and a different request retires that result.
  const [finished, setFinished] = useState<PipState | null>(null);
  if (finished && finished !== state) setFinished(null);
  const pose = pipState(state, reduced, finished === state);
  const frame = usePointing(anchor, reduced || pose === "hidden" ? undefined : guide);
  const expression = useExpression(pose, !!wave && !reduced);
  if (pose === "hidden") return null;
  return (
    <span
      aria-hidden="true"
      data-guiding={frame?.guide}
      className={styles.anchor}
      ref={anchor}
      style={{ width: size, height: size }}
    >
      {frame ? (
        <>
          {!frame.coaching && (
            <span className={styles.home} style={{ opacity: frame.away }}>
              {guide === "practice" || guide === "lesson" ? "Minimize Pip" : "Talk to Pip"}
            </span>
          )}
          {createPortal(
            <div
              data-pip-overlay={frame.guide}
              data-phase={frame.phase}
              className={styles.overlay}
              aria-hidden="true"
            >
              <div
                className={styles.halo}
                style={{
                  left: frame.target.left - 4,
                  top: frame.target.top - 4,
                  width: frame.target.right - frame.target.left + 8,
                  height: frame.target.bottom - frame.target.top + 8,
                  opacity: frame.halo,
                  borderRadius: frame.radius,
                }}
              />
              <div
                className={styles.traveler}
                style={{
                  transform:
                    "translate3d(" + frame.left + "px," + frame.top + "px,0) scale(" + frame.size / 168 + ")",
                }}
              >
                <PipArt letterFrames={nori} state="idle" pose={frame.pose} reduced={false} />
              </div>
            </div>,
            document.body,
          )}
        </>
      ) : (
        <PipArt
          letterFrames={nori}
          pose={expression}
          state={pose}
          reduced={reduced}
          onFinish={(event) => {
            if (event.target === event.currentTarget) setFinished(state);
          }}
        />
      )}
    </span>
  );
}
