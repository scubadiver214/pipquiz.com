// All joints use the same 448-unit stage. The pencil pivots about its tip.
export type Point = { x: number; y: number };
export type Hand = -1 | 1;
export type Gesture = {
  side: Hand;
  bend: number;
  lift: number;
  reach: number;
  look: Point;
  aim: Point;
  scratch: number;
  blink: number;
};
export const rest: Gesture = {
  side: 1,
  bend: 0,
  lift: 0,
  reach: 0,
  scratch: 0,
  blink: 0,
  look: { x: 0, y: 0 },
  aim: { x: 500, y: 224 },
};
export function ease(t: number, start: number, end: number) {
  const u = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return u * u * (3 - 2 * u);
}
export function envelope(t: number, start: number, peak: number, release: number, end: number) {
  return ease(t, start, peak) - ease(t, release, end);
}
export function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

// Anticipate, settle into the bent thumbs-up from assets/pip-animation.png,
// uncurl the index finger, then bring the hand home before straightening.
export function gesture(t: number, aim?: Point, side: Hand = 1): Gesture {
  const lift = envelope(t, 0.06, 0.3, 0.77, 0.97);
  const reach = aim ? envelope(t, 0.38, 0.54, 0.72, 0.87) : 0;
  const lean = envelope(t, 0.08, 0.29, 0.75, 1);
  const bend = side * (lean - 0.45 * reach - 0.14 * envelope(t, 0, 0.065, 0.065, 0.15));
  const gaze = aim ? envelope(t, 0.31, 0.45, 0.77, 0.92) : 0;
  const dx = (aim?.x ?? 250) - 250;
  const dy = (aim?.y ?? 185) - 185;
  const distance = Math.max(1, Math.hypot(dx, dy));
  return {
    side,
    bend,
    lift,
    reach,
    aim: aim ?? rest.aim,
    scratch: 0,
    blink: aim ? envelope(t, 0.015, 0.045, 0.05, 0.09) : 0,
    look: { x: mix(-2 * bend, (9 * dx) / distance, gaze), y: mix(4 * lean, (9 * dy) / distance, gaze) },
  };
}

export function arm(side: Hand, pose: Gesture) {
  const { bend, aim } = pose;
  const active = side === pose.side;
  const lift = active ? pose.lift : 0;
  const reach = active ? pose.reach : 0;
  const scratch = active ? pose.scratch : 0;
  const x = 250 + side * 73 - 13 * bend;
  const y = 231 + side * 13 * bend;
  // Keep the elbow outside the silhouette even for targets directly above Pip.
  const wx = x + side * (46 + 25 * lift + 8 * reach - 32 * scratch);
  const wy = mix(y + 43 - 52 * lift, y + 58 * Math.tanh((aim.y - y) / 105), reach) - 94 * scratch;
  const angle = (Math.atan2(aim.y - wy, side * (aim.x - wx)) * 180) / Math.PI;
  const wrist = mix(66 - lift * 96, angle, reach) - 95 * scratch;
  const elbowX = x + side * (42 + 6 * reach + 67 * scratch);
  const elbowY = y + 7 + 51 * lift - 40 * reach - 12 * scratch;
  return {
    path: ["M", x, y, "Q", elbowX, elbowY, wx, wy].join(" "),
    glove: "translate(" + wx + " " + wy + ") scale(" + side + " 1) rotate(" + wrist + ")",
    thumb: lift * (1 - reach),
    reach,
    wx,
    wy,
    wrist,
  };
}
