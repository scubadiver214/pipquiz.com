import { pipConfig } from "./pipConfig";
export type PipBox = { top: number; right: number; bottom: number; left: number };
export type Side = "left" | "right";
export type PipPosition = { top: number; left: number; side: Side };
export type PlacePipInput = {
  viewport: { width: number; height: number };
  size: { width: number; height: number };
  insets: PipBox;
  obstacles: PipBox[];
  prefer?: Side;
};
export function overlaps(a: PipBox, b: PipBox) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

const { edge, gap, breakpoint } = pipConfig.placement;
// Scan each rail from bottom to top. If neither has a safe gap the page must
// reserve space in normal flow. Never clamp into an excluded rectangle.
export function placePip({
  viewport,
  size,
  insets,
  obstacles,
  prefer = "right",
}: PlacePipInput): PipPosition | null {
  if (viewport.width < breakpoint || size.width + edge * 2 + insets.left + insets.right > viewport.width)
    return null;
  const high = edge + insets.top;
  const low = viewport.height - edge - insets.bottom - size.height;
  const choices: PipPosition[] = [];
  for (const side of [prefer, prefer === "left" ? "right" : "left"] as const) {
    const left = side === "left" ? edge + insets.left : viewport.width - edge - insets.right - size.width;
    const column = obstacles
      .filter((b) => b.left < left + size.width + gap && b.right > left - gap)
      .sort((a, b) => b.bottom - a.bottom);
    let top = low;
    for (const b of column) {
      if (top >= b.bottom + gap) break;
      if (top + size.height + gap > b.top) top = b.top - gap - size.height;
    }
    if (top >= high) choices.push({ top: Math.floor(top), left, side });
  }
  if (choices.length === 2 && choices[1].top > choices[0].top + viewport.height * 0.34) return choices[1];
  return choices[0] ?? null;
}

export function safeTravel(
  from: PipPosition,
  to: PipPosition,
  size: PlacePipInput["size"],
  obstacles: PipBox[],
) {
  const route = {
    left: Math.min(from.left, to.left) - gap,
    top: Math.min(from.top, to.top) - gap,
    right: Math.max(from.left, to.left) + size.width + gap,
    bottom: Math.max(from.top, to.top) + size.height + gap,
  };
  return !obstacles.some((b) => overlaps(b, route));
}
