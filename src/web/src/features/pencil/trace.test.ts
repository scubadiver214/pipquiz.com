import { expect, test } from "vitest";
import { staysOnPath, type Point } from "./trace";

test("checks the entire stroke, including between pointer samples", () => {
  const path: Point[] = [[10, 10], [10, 80], [80, 80]];
  expect(staysOnPath(path, path, false)).toBe(true);
  expect(staysOnPath([path[0], [0, 10], path[1], path[2]], path, false)).toBe(false);
  expect(staysOnPath([path[0], path[2]], path, false)).toBe(false);
  expect(staysOnPath([path[0], path[2]], path, true)).toBe(true);
});
