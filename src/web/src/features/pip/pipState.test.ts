import { expect, it } from "vitest";
import { isPipState, pipState } from "./pipState";

it("only accepts a known pose, including when a provider suggests one", () => {
  for (const state of ["constructor", "__proto__", "angry", null, {}, ["idle"]])
    expect(isPipState(state)).toBe(false);
  expect(isPipState("talking")).toBe(true);
});

it("settles one-shot poses without resetting a new or sustained pose", () => {
  for (const state of ["entering", "encouraging", "excited", "celebrating", "surprised"] as const) {
    expect(pipState(state, false)).toBe(state);
    expect(pipState(state, false, true)).toBe("idle");
  }
  for (const state of [
    "talking",
    "listening",
    "curious",
    "thinking",
    "resting",
    "writing",
    "teaching",
  ] as const)
    expect(pipState(state, false, true)).toBe(state);
  expect(pipState("leaving", false, true)).toBe("hidden");
});

it("never waits on motion to hide a reduced-motion character", () => {
  expect(pipState("hidden", true)).toBe("hidden");
  expect(pipState("leaving", true)).toBe("hidden");
  expect(pipState("entering", true)).toBe("idle");
  expect(pipState("celebrating", true)).toBe("idle");
});
