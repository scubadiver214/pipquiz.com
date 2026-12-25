export type Point = [number, number];

function distanceToSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

export function staysOnPath(line: Point[], path: Point[], closed: boolean): boolean {
  return line.every((end, index) => {
    const start = line[Math.max(0, index - 1)];
    const steps = Math.max(1, Math.ceil(Math.hypot(end[0] - start[0], end[1] - start[1]) * 2));
    for (let i = 0; i <= steps; i++) {
      const p: Point = [start[0] + (end[0] - start[0]) * i / steps, start[1] + (end[1] - start[1]) * i / steps];
      if (!path.some((a, j) => (closed || j + 1 < path.length) &&
        distanceToSegment(p, a, path[(j + 1) % path.length]) <= 4)) return false;
    }
    return true;
  });
}
