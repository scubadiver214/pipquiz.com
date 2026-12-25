export type Point = [number, number];

function distanceToSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

export function advance(line: Point[], end: Point, path: Point[], closed: boolean): Point[] {
  const start = line[line.length - 1];
  if (!start) return line;
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const steps = Math.ceil(Math.hypot(dx, dy) * 2);
  let last = start;
  for (let i = 1; i <= steps; i++) {
    const p: Point = [start[0] + dx * i / steps, start[1] + dy * i / steps];
    // The track radius is 6 and the pencil radius is 2. Leave half a unit
    // for the gap between samples, including where two segments meet.
    if (!path.some((a, j) => (closed || j + 1 < path.length) &&
      distanceToSegment(p, a, path[(j + 1) % path.length]) <= 3.5)) break;
    last = p;
  }
  return last === start ? line : [...line, last];
}
