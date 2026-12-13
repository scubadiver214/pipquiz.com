import { overlaps, type PipBox } from "./placePip";
import { ease, envelope, gesture, mix, type Point } from "./pipRig";

export type Guide = "activity" | "level" | "practice" | "lesson" | "clue";
type Spot = Point & { size: number };
type Screen = { width: number; height: number };

function center(box: PipBox) {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}
function bounds({ x, y, size }: Spot) {
  const r = size / 2;
  return { left: x - r, top: y - r, right: x + r, bottom: y + r };
}

function clear(from: Spot, to: Spot, obstacles: PipBox[], viewport: Screen) {
  const a = bounds(from),
    b = bounds(to);
  const route = {
    left: Math.min(a.left, b.left) - 2,
    right: Math.max(a.right, b.right) + 2,
    top: Math.min(a.top, b.top) - 6,
    bottom: Math.max(a.bottom, b.bottom) + 2,
  };
  return (
    route.left >= 0 &&
    route.right <= viewport.width &&
    route.top >= 0 &&
    route.bottom <= viewport.height &&
    !obstacles.some((box) => overlaps(route, box))
  );
}

// Leave the narrow dock at the resting size, then grow as Pip gets closer.
// Test both swept rectangles, including the small arc of the hop.
function midpoint(home: Spot, stop: Spot) {
  return { x: home.x, y: mix(home.y, stop.y, 0.5), size: home.size };
}

export function waypoint(home: Spot, target: PipBox, obstacles: PipBox[], viewport: Screen): Spot {
  const middle = center(target);
  const avoid = [target, ...obstacles];
  let fallback = home;
  for (const size of [168, 128, home.size]) {
    const r = size / 2 + 8;
    const x = home.x < middle.x ? target.left - r : target.right + r;
    const rail = Math.max(r, Math.min(viewport.width - r, home.x));
    const y = Math.max(r, Math.min(viewport.height - r, middle.y));
    const row = Math.max(r, Math.min(viewport.height - r, home.y));
    for (const spot of [
      { x, y },
      { x: rail, y },
      { x, y: row },
      { x: rail, y: row },
    ]) {
      const stop = { ...spot, size };
      const mid = midpoint(home, stop);
      if (!clear(home, mid, avoid, viewport) || !clear(mid, stop, avoid, viewport)) continue;
      // A smaller Pip beside the correct row is easier to follow than
      // pointing diagonally past several other choices.
      if (stop.y === y) return stop;
      if (fallback === home) fallback = stop;
      break;
    }
  }
  return fallback;
}

export function pointFrame(t: number, home: Spot, stop: Spot, target: PipBox) {
  const travel = envelope(t, 0.025, 0.34, 0.72, 1);
  const approach = home.y === stop.y ? travel : ease(travel, 0.5, 1);
  const hop = Math.sin(Math.PI * travel) * Math.min(6, Math.abs(stop.x - home.x) * 0.12);
  const x = mix(home.x, stop.x, approach);
  const y = mix(home.y, stop.y, travel) - hop;
  const size = mix(home.size, stop.size, approach);
  const focus = center(target);
  const aim = { x: 250 + (448 * (focus.x - x)) / size, y: 224 + (448 * (focus.y - y)) / size };
  const pose = gesture(t, aim, focus.x < stop.x ? -1 : 1);
  const phase = t < 0.26 ? "lift" : t < 0.38 ? "thumb" : t < 0.54 ? "extend" : t < 0.72 ? "point" : "return";
  return {
    pose,
    phase,
    halo: envelope(t, 0.4, 0.54, 0.7, 0.86),
    away: ease(Math.hypot(home.x - x, home.y - y), home.size * 0.65, home.size),
    left: x - size / 2,
    top: y - size / 2,
    size,
    target,
  };
}
