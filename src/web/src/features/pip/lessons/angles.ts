import type { Point } from "../pipRig";

export const pivot = { x: 160, y: 118 };
export const radius = 36;
export const cardRadius = 28;
export const pairs = [
  [
    { label: "A", degrees: 20, length: 78 },
    { label: "B", degrees: 65, length: 46 },
  ],
  [
    { label: "A", degrees: 65, length: 72 },
    { label: "B", degrees: 20, length: 52 },
  ],
] as const;
export type Angle = (typeof pairs)[number][number];
export function wider(pair: readonly Angle[]) {
  return pair.reduce((a, b) => (a.degrees > b.degrees ? a : b)).label;
}

export function endpoint(p: Point, length: number, degrees: number) {
  const radians = (degrees * Math.PI) / 180;
  return { x: p.x + length * Math.cos(radians), y: p.y - length * Math.sin(radians) };
}

export function arc(p: Point, r: number, degrees: number) {
  const end = endpoint(p, r, degrees);
  return `M${p.x + r} ${p.y} A${r} ${r} 0 0 0 ${end.x} ${end.y}`;
}

export function scissors(extension: number, rotation: number) {
  const degrees = 20 + 45 * rotation;
  const length = 72 + 48 * extension;
  const blades = [0, degrees].map((direction) => ({
    direction,
    start: endpoint(pivot, 8, direction),
    tip: endpoint(pivot, length, direction),
    oldTip: endpoint(pivot, 72, direction),
    handle: endpoint(pivot, 28, direction + 180),
  }));
  return { blades, degrees, radius, length };
}
