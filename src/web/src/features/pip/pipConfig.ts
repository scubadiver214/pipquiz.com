export const pipConfig = {
  maxAppearances: 3,
  typing: 28,
  leave: 20_000,
  idle: 90_000,
  messageLength: 280,
  lines: 4,
  windows: { low: [12, 20], normal: [6, 12], high: [3, 6] },
  motion: {
    enter: 600,
    peek: 360,
    greet: 410,
    exit: 430,
    open: 300,
    close: 180,
    move: 380,
    point: 2880,
    gesture: 810,
    blink: 240,
    nod: 390,
    sleepy: 45_000,
    bounce: 12,
    beats: 2,
    stiffness: 196,
    damping: 17,
    idleSeconds: { low: [13, 23], normal: [8, 17], high: [6, 13] },
  },
  placement: { edge: 14, gap: 10, compact: 84, wide: 108, breakpoint: 700, bubble: 352 },
  coaching: {
    encourageAt: 2,
    clueAt: 3,
    visualAt: 4,
    slowMs: 60_000,
    idleMs: 90_000,
    breakMs: 15 * 60_000,
    gapMs: { low: 180_000, normal: 90_000, high: 45_000 },
    timed: ["stopgo", "memory", "hands", "pencil"],
  },
} as const;
export type Frequency = keyof typeof pipConfig.windows;
export function randomGap(frequency: Frequency, random = Math.random()) {
  const [min, max] = pipConfig.windows[frequency];
  return (min + (max - min) * random) * 60_000;
}
export function idleGap(frequency: Frequency, random = Math.random()) {
  const [min, max] = pipConfig.motion.idleSeconds[frequency];
  return (min + (max - min) * random) * 1_000;
}
