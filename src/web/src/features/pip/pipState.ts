// Only the outermost animation finishes a pose. Facial animations cannot interrupt it.
const afterPose = {
  hidden: "hidden",
  entering: "idle",
  idle: "idle",
  talking: "talking",
  listening: "listening",
  thinking: "thinking",
  curious: "curious",
  encouraging: "idle",
  excited: "idle",
  celebrating: "idle",
  surprised: "idle",
  teaching: "teaching",
  writing: "writing",
  resting: "resting",
  leaving: "hidden",
} as const;

export type PipState = keyof typeof afterPose;

export function isPipState(value: unknown): value is PipState {
  return typeof value === "string" && Object.hasOwn(afterPose, value);
}

export function pipState(requested: PipState, reduced: boolean, finished = false): PipState {
  if (reduced) return requested === "leaving" || requested === "hidden" ? "hidden" : "idle";
  return finished ? afterPose[requested] : requested;
}
