import { expect, test } from "vitest";
import { advance, type Point } from "./trace";

test("a fast stroke cannot cross the inside of a bend or leave the track", () => {
  const path: Point[] = [[10, 10], [10, 80], [80, 80]];
  const start = [path[0]];
  expect(advance(start, path[2], path, false).at(-1)![0]).toBeLessThan(14);
  expect(advance(start, [0, 10], path, false).at(-1)![0]).toBeGreaterThanOrEqual(6.5);
  expect(advance(advance(start, path[1], path, false), path[2], path, false)).toEqual(path);
  expect(advance(start, path[2], path, true)).toEqual([path[0], path[2]]);
});
