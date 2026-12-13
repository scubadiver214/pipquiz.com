import { pipConfig } from "./pipConfig";
import type { PipState } from "./pipState";

const timing = pipConfig.motion;
export const entrances = ["peek", "spring", "climb", "hop", "drop", "slide"] as const;
export const exits = ["retreat", "goodbye", "sink"] as const;
export const gestures = ["blink", "sway", "glance", "nod", "wave", "tilt"] as const;
export type Variation =
  (typeof entrances)[number] | (typeof exits)[number] | (typeof gestures)[number] | "sleep";
export function pick<T>(choices: readonly T[], last: T | undefined, random = Math.random()) {
  const allowed = choices.length > 1 ? choices.filter((x) => x !== last) : choices;
  return allowed[Math.min(allowed.length - 1, Math.floor(random * allowed.length))];
}

// Sample an underdamped spring once. CSS handles interpolation on the compositor.
export function spring(stiffness: number, damping: number, duration: number) {
  const half = damping / 2;
  const w = Math.sqrt(Math.max(1, stiffness - half ** 2));
  const points = Array.from({ length: 25 }, (_, i) => {
    if (i === 24) return 1;
    const t = ((i / 24) * duration) / 1000;
    return Number((1 - Math.exp(-half * t) * (Math.cos(w * t) + (half / w) * Math.sin(w * t))).toFixed(4));
  });
  return "linear(" + points.join(",") + ")";
}
export const springEase = spring(timing.stiffness, timing.damping, timing.enter);

type Phase =
  | "hidden"
  | "peeking"
  | "entering"
  | "bouncing"
  | "idle"
  | "curious"
  | "opening"
  | "conversation"
  | "repositioning"
  | "dismissing"
  | "sleeping"
  | "exiting"
  | "gesture";
export type Motion = { phase: Phase; variation: Variation; expand: boolean; exit: boolean };
export const initialMotion: Motion = { phase: "hidden", variation: "spring", expand: false, exit: false };
export type Action =
  | { type: "enter" | "open" | "gesture" | "dismiss"; variation: Variation }
  | { type: "move" | "close" | "still" }
  | { type: "finished"; current: Motion };

export function duration({ phase, variation }: Motion) {
  switch (phase) {
    case "peeking":
      return timing.peek;
    case "entering":
    case "bouncing":
      return timing.enter;
    case "curious":
      return timing.greet;
    case "opening":
      return timing.open;
    case "repositioning":
      return timing.move;
    case "dismissing":
      return timing.close;
    case "exiting":
      return timing.exit;
    case "gesture":
      return variation === "blink" ? timing.blink : variation === "nod" ? timing.nod : timing.gesture;
    default:
      return 0;
  }
}
export function hasBubble(phase: Phase) {
  return phase === "opening" || phase === "conversation" || phase === "dismissing";
}

// Explicit requests supersede scenery. Only the current step may advance the sequence.
export function transition(m: Motion, action: Action): Motion {
  const phase = (next: Phase): Motion => ({ ...m, phase: next });
  switch (action.type) {
    case "open":
    case "enter": {
      const expand = action.type === "open";
      if (!expand && m.phase !== "hidden") return m;
      if (expand && ["entering", "peeking", "bouncing"].includes(m.phase)) return { ...m, expand };
      const variation = action.variation;
      const start =
        m.phase !== "hidden" && m.phase !== "exiting"
          ? "curious"
          : variation === "peek"
            ? "peeking"
            : variation === "hop"
              ? "bouncing"
              : "entering";
      return { phase: start, variation, expand, exit: false };
    }
    case "gesture":
      if (m.phase !== "idle" && m.phase !== "sleeping") return m;
      return {
        ...m,
        variation: action.variation,
        phase: action.variation === "sleep" ? "sleeping" : "gesture",
      };
    case "move":
      return m.phase === "idle" ? phase("repositioning") : m;
    case "close":
    case "dismiss": {
      const exit = action.type === "dismiss";
      return {
        phase: hasBubble(m.phase) ? "dismissing" : exit ? "exiting" : "idle",
        expand: false,
        exit,
        variation: action.type === "dismiss" ? action.variation : "nod",
      };
    }
    case "still":
      return phase(m.exit || m.phase === "hidden" ? "hidden" : m.expand ? "conversation" : "idle");
    case "finished":
      if (m !== action.current) return m;
      switch (m.phase) {
        case "peeking":
          return phase("entering");
        case "entering":
        case "bouncing":
          return phase(m.expand ? "curious" : "idle");
        case "curious":
          return phase("opening");
        case "opening":
          return phase("conversation");
        case "dismissing":
          return phase(m.exit ? "exiting" : "idle");
        case "exiting":
          return phase("hidden");
        case "gesture":
        case "repositioning":
          return phase("idle");
        default:
          return m;
      }
  }
}

export function expression(m: Motion, pose: PipState) {
  switch (m.phase) {
    case "conversation":
      return pose === "talking" ? "speaking" : pose === "teaching" ? "demonstrating" : pose;
    case "opening":
      return "listening";
    case "gesture":
      return m.variation;
    default:
      return m.phase;
  }
}
