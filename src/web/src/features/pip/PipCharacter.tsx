"use client";

import { useRef, type ReactNode, type CSSProperties } from "react";
import PipAvatar, { type PipState } from "./PipAvatar";
import type { Guide } from "./guidance";
import { usePipPosition } from "./usePipPosition";
import { pipConfig } from "./pipConfig";
import { expression, springEase, duration, type Motion } from "./motion";
import styles from "./pipMotion.module.css";

type Props = {
  children: ReactNode;
  path: string;
  motion: Motion;
  pose: PipState;
  guide?: Guide;
  open: boolean;
  reduced: boolean;
  onWake: () => void;
  onTalk: () => void;
  onDismissed: () => void;
};
const { placement, motion: timing } = pipConfig;

export default function PipCharacter({
  children,
  path,
  motion,
  pose,
  guide,
  open,
  reduced,
  onWake,
  onTalk,
  onDismissed,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  usePipPosition(root, path);
  const action = expression(motion, pose);
  const hidden = motion.phase === "hidden" || (reduced && motion.exit);
  const face: PipState = reduced
    ? "idle"
    : motion.phase === "conversation"
      ? pose
      : motion.phase === "curious"
        ? "curious"
        : motion.phase === "sleeping" ? "resting" : "idle";
  return (
    <div
      ref={root}
      className={styles.stage}
      data-pip-stage=""
      data-placement={open || !!children ? "corner" : "floating"}
      data-side="right"
      data-hub={path === "/hub"}
      data-still={reduced}
      data-state={action}
      data-variation={motion.variation}
      data-expanded={open || !!children}
      style={
        {
          "--spring": springEase,
          "--hop": timing.bounce + "px",
          "--beats": timing.beats,
          "--beat": timing.enter / timing.beats + "ms",
          "--duration": duration(motion) + "ms",
          "--open": timing.open + "ms",
          "--close": timing.close + "ms",
          "--compact": placement.compact + "px",
          "--wide": placement.wide + "px",
          "--bubble": placement.bubble + "px",
        } as CSSProperties
      }
    >
      <div className={styles.cluster} data-pip-character="" data-pose={reduced ? "idle" : action}>
        <button
          type="button"
          data-pip-talk=""
          aria-label="Talk to Pip"
          aria-expanded={open}
          className={hidden ? styles.launcher : styles.talk}
          onPointerEnter={onWake}
          onFocus={onWake}
          onClick={onTalk}
        >
          {hidden ? (
            "Talk to Pip"
          ) : (
            <span className={styles.actor}>
              <PipAvatar
                state={face}
                guide={guide}
                wave={action === "wave" || (motion.phase === "exiting" && motion.variation === "goodbye")}
                size={placement.wide}
                reduced={reduced}
              />
            </span>
          )}
        </button>
        {!open && !hidden && !motion.exit && (
          <button className={styles.dismiss} type="button" aria-label="Hide Pip" onClick={onDismissed}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none">
              <path d="M8 8l8 8m0-8-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
      {children}
    </div>
  );
}
