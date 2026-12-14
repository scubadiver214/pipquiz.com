import { describe, it, expect } from "vitest";
import { placePip, overlaps, safeTravel, type PlacePipInput } from "./placePip";
import { pipConfig } from "./pipConfig";

const { edge, gap } = pipConfig.placement;
const input: PlacePipInput = {
  viewport: { width: 1000, height: 800 },
  size: { width: 150, height: 140 },
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  obstacles: [],
};
describe("collision-free companion placement", () => {
  it("allows a preferred side with safe area insets", () => {
    expect(placePip(input)).toEqual({ left: 850 - edge, top: 660 - edge, side: "right" });
    expect(placePip({ ...input, prefer: "left", insets: { ...input.insets, left: 15, bottom: 36 } })).toEqual(
      { left: edge + 15, top: 624 - edge, side: "left" },
    );
  });
  it("moves above an obstacle and changes sides when a rail is full", () => {
    const control = { left: 800, right: 999, top: 720, bottom: 800 };
    expect(placePip({ ...input, obstacles: [control] })).toEqual({
      left: 850 - edge,
      top: 720 - gap - 140,
      side: "right",
    });
    expect(placePip({ ...input, obstacles: [{ ...control, top: 0 }] })?.side).toBe("left");
  });
  it("keeps floating Pip centered above Help and yields to blocked controls", () => {
    const help = { left: 795, right: 905, top: 725, bottom: 780 };
    const docked = { ...input, help, prefer: "left" as const };
    expect(placePip(docked)).toEqual({ left: 775, top: 725 - gap - 140, side: "right" });
    expect(placePip({ ...docked, obstacles: [{ ...help, top: 0 }] })).toBeNull();
  });
  it("reserves the entire expanded bubble and falls back to an inline slot", () => {
    expect(
      placePip({
        ...input,
        size: { width: 360, height: 560 },
        obstacles: [{ top: 300, bottom: 400, left: 50, right: 990 }],
      }),
    ).toBeNull();
    expect(placePip({ ...input, viewport: { width: 375, height: 812 } })).toBeNull();
    expect(placePip({ ...input, viewport: { width: 1024, height: 135 } })).toBeNull();
  });
  it("never moves across a protected target even when both endpoints fit", () => {
    const a = placePip(input)!,
      b = placePip({ ...input, prefer: "left" })!;
    expect(safeTravel(a, b, input.size, [])).toBe(true);
    expect(safeTravel(a, b, input.size, [{ top: 600, bottom: 730, left: 440, right: 560 }])).toBe(false);
  });
  it("either finds a free rectangle or declines to float for dense layouts", () => {
    for (let i = 0; i < 80; i++) {
      const obstacles = Array.from({ length: (i % 10) + 1 }, (_, j) => {
        const left = (i * 123 + j * 17) % 980,
          top = (i * 57 + j * 130) % 780;
        return { left, top, right: left + 240, bottom: top + 120 };
      });
      const p = placePip({ ...input, obstacles });
      if (!p) continue;
      expect(p.top).toBeGreaterThanOrEqual(edge);
      expect(obstacles.some((b) => overlaps({ ...p, right: p.left + 150, bottom: p.top + 140 }, b))).toBe(
        false,
      );
    }
  });
});
