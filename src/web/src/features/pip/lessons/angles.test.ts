import { expect, it } from "vitest";
import { cardRadius, pairs, pivot, scissors, wider } from "./angles";

const distance = (p: typeof pivot) => Math.hypot(p.x - pivot.x, p.y - pivot.y);
it("extends the blades along their axes without changing the opening or handles", () => {
  for (let i = 0; i <= 20; i++) {
    const { blades, radius } = scissors(i / 20, 0);
    expect(radius).toBe(36);
    for (const [index, blade] of blades.entries()) {
      expect(distance(blade.tip)).toBeCloseTo(72 + (48 * i) / 20);
      expect(distance(blade.handle)).toBeCloseTo(28);
      expect((Math.atan2(pivot.y - blade.tip.y, blade.tip.x - pivot.x) * 180) / Math.PI).toBeCloseTo(
        index * 20,
      );
    }
  }
});
it("rotates a handle and blade together without stretching either", () => {
  for (let i = 0; i <= 45; i++) {
    const {
      blades: [, blade],
      radius,
      degrees,
    } = scissors(1, i / 45);
    expect(radius).toBe(36);
    expect(degrees).toBeCloseTo(20 + i);
    expect(distance(blade.tip)).toBeCloseTo(120);
    for (const axis of ["x", "y"] as const)
      expect((blade.tip[axis] - pivot[axis]) / 120).toBeCloseTo((pivot[axis] - blade.handle[axis]) / 28);
  }
});
it("reverses the answer and varies the lengths without changing arc radius", () => {
  expect(pairs.map(wider)).toEqual(["B", "A"]);
  expect(pairs[0].map((a) => a.degrees)).toEqual([20, 65]);
  expect(pairs.flat().every((a) => a.length > cardRadius)).toBe(true);
});
