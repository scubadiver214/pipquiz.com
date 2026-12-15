import { forms, type Shape, type Exclusion, type Form } from "./scoring";

export const slotMs = 2250;
export const activeMs = 1800;
// Pilot tolerance. Even during a blank, a stalled display invalidates the run.
export const maxFrameGap = 150;
export const warmup: readonly Shape[] = ["star", "moon", "moon", "star", "star", "moon"];
export type Input = "Touch" | "Mouse" | "Pen" | "Keyboard" | "Button";
export type Outcome = { reason: Exclusion } | { presses: boolean[]; input?: Input };
export type Mode = { kind: "practice" } | { kind: "round"; form: Form; input: Input };

export function passed(presses: readonly boolean[]) {
  if (presses.length !== warmup.length) return false;
  let hits = 0, skips = 0;
  warmup.forEach((shape, index) => {
    if (shape === "star" && presses[index] === true) hits++;
    if (shape === "moon" && presses[index] === false) skips++;
  });
  return hits >= 2 && skips >= 2;
}

// Only a paint frame can advance the visible stimulus or complete a round.
// A press must fall in BOTH the painted slot and its absolute active interval.
export function createRunner(mode: Mode, start: number, paint: (shape: Shape | null) => void,
  finish: (outcome: Outcome) => void) {
  const order = mode.kind === "practice" ? warmup : forms[mode.form];
  const presses: boolean[] = Array(order.length).fill(false);
  let input = mode.kind === "round" ? mode.input : undefined;
  let visible = -1;
  let previous = start;
  let ended = false;

  function end(outcome: Outcome) {
    if (ended) return;
    ended = true;
    paint(null);
    finish(outcome);
  }
  function valid(now: number) {
    if (ended) return false;
    if (!Number.isFinite(now) || now < previous || now - previous > maxFrameGap) {
      end({ reason: "timing" });
      return false;
    }
    return true;
  }
  function frame(now: number) {
    if (!valid(now)) return;
    previous = now;
    const elapsed = now - start;
    if (elapsed >= order.length * slotMs) return end({ presses, input });
    const index = elapsed % slotMs < activeMs ? Math.floor(elapsed / slotMs) : -1;
    if (visible !== index) {
      visible = index;
      paint(index === -1 ? null : order[index]);
    }
  }
  function press(now: number, source: Input) {
    if (!valid(now) || visible < 0 || presses[visible]) return;
    const offset = now - start - visible * slotMs;
    if (offset < 0 || offset >= activeMs) return;
    if (input && source !== input) return end({ reason: "input" });
    input = source;
    presses[visible] = true;
  }
  frame(start);
  return { frame, press, stop: (reason: Exclusion) => end({ reason }) };
}
