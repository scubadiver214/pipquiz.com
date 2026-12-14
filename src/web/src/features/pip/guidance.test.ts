import { expect, it } from "vitest";
import { pointFrame, waypoint } from "./guidance";
import { arm, gesture, rest } from "./pipRig";
import { overlaps } from "./placePip";

const screen = { width: 1440, height: 900 };
const home = { x: 1360, y: 660, size: 108 };
const target = { left: 728, right: 1240, top: 358, bottom: 506 };

it("passes through the bent thumb pose, then unfurls a pointing finger and settles", () => {
  const reference = gesture(0.32, { x: 800, y: 220 });
  expect(reference.bend).toBe(1);
  expect(arm(1, reference)).toMatchObject({ thumb: 1, reach: 0 });
  expect(arm(-1, reference)).toMatchObject({ thumb: 0, reach: 0 });
  for (const side of [-1, 1] as const) {
    for (const t of [0, 1]) {
      const pose = gesture(t, { x: 700, y: 100 }, side);
      expect(arm(side, pose).glove).toEqual(arm(side, rest).glove);
      expect(pose.bend).toBeCloseTo(0);
      expect(pose.reach).toBe(0);
    }
  }
});

it("aims the wrist and gaze at the actual target in either direction and at steep angles", () => {
  for (const aim of [
    { x: 900, y: 220 },
    { x: -700, y: 300 },
    { x: 260, y: -400 },
    { x: 230, y: 1000 },
  ]) {
    const side = aim.x < 250 ? -1 : 1;
    const pose = gesture(0.62, aim, side);
    const { wx, wy, wrist, thumb, reach } = arm(side, pose);
    expect(thumb).toBe(0);
    expect(reach).toBe(1);
    const rad = (wrist * Math.PI) / 180;
    const distance = Math.hypot(aim.x - wx, aim.y - wy);
    expect(wx + side * Math.cos(rad) * distance).toBeCloseTo(aim.x);
    expect(wy + Math.sin(rad) * distance).toBeCloseTo(aim.y);
    expect(Math.sign(pose.look.x)).toBe(side);
    expect(Math.sign(pose.look.y)).toBe(Math.sign(aim.y - 185));
  }
});

it("leaves room for nearby controls and approaches the card along a free margin", () => {
  const control = { left: 1240, right: 1302, top: 637, bottom: 681 };
  const stop = waypoint(home, target, [control], screen);
  expect(stop).toEqual({ x: 1332, y: 432, size: 168 });
  for (let i = 0; i <= 100; i++) {
    const { top, left, size } = pointFrame(i / 100, home, stop, target);
    const box = { top, left, right: left + size, bottom: top + size };
    expect(overlaps(box, target) || overlaps(box, control)).toBe(false);
    expect(box.right).toBeLessThanOrEqual(screen.width);
  }
  for (const t of [0, 1]) {
    expect(pointFrame(t, home, stop, target)).toMatchObject({
      halo: 0,
      away: 0,
      left: 1306,
      top: 606,
      size: 108,
    });
  }
});

it("keeps pointing from home on crowded layouts and never crosses a protected strip", () => {
  const strip = { left: 0, right: 1440, top: 515, bottom: 600 };
  const stop = waypoint(home, target, [strip], screen);
  expect(stop.y - stop.size / 2).toBeGreaterThan(strip.bottom);
  const compact = { x: 305, y: 210, size: 84 };
  const small = { width: 375, height: 700 };
  const blocked = waypoint(compact, target, [{ left: 0, top: 0, bottom: 700, right: 375 }], small);
  expect(blocked).toEqual(compact);
  expect(pointFrame(0.65, compact, blocked, target)).toMatchObject({ phase: "point", halo: 1, away: 0 });
});

it("uses the smaller size to line up with a row beneath a heading", () => {
  const heading = { left: 0, top: 0, right: 1100, bottom: 178 };
  const card = { left: 120, top: 214, right: 507, bottom: 286 };
  const stop = waypoint({ x: 835, y: 565, size: 108 }, card, [heading], { width: 1100, height: 820 });
  expect(stop).toEqual({ x: 579, y: 250, size: 128 });
});
