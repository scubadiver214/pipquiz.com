import { it, expect } from "vitest";
import {
  duration,
  entrances,
  exits,
  expression,
  initialMotion,
  pick,
  springEase,
  transition,
  type Motion,
} from "./motion";
import { createSchedules, eligible, record, settingsFor, intensity, type Intensity } from "./interaction";
import type { Preferences } from "./pipApi";
import { idleGap } from "./pipConfig";

function finish(m: Motion) {
  return transition(m, { type: "finished", current: m });
}
it("precedes speech with a finite entrance, a greeting and a spring bubble", () => {
  for (const variation of entrances) {
    let m = transition(initialMotion, { type: "open", variation });
    if (variation === "peek") {
      expect(m.phase).toBe("peeking");
      m = finish(m);
    }
    expect(duration(m)).toBeGreaterThan(0);
    m = finish(m);
    expect(m.phase).toBe("curious");
    m = finish(m);
    expect(m.phase).toBe("opening");
    m = finish(m);
    expect(expression(m, "talking")).toBe("speaking");
    expect(expression(m, "teaching")).toBe("demonstrating");
    expect(transition(m, { type: "gesture", variation: "sway" })).toBe(m);
    expect(transition(m, { type: "move" })).toBe(m);
    expect(finish(transition(m, { type: "close" })).phase).toBe("idle");
    for (const exit of exits) {
      const closing = transition(m, { type: "dismiss", variation: exit });
      expect(closing.phase).toBe("dismissing");
      expect(finish(closing).phase).toBe("exiting");
      expect(finish(finish(closing)).phase).toBe("hidden");
    }
  }
});
it("ignores stale completions and immediately settles in reduced motion", () => {
  const enter = transition(initialMotion, { type: "open", variation: "peek" });
  const dismissed = transition(enter, { type: "dismiss", variation: "sink" });
  expect(transition(dismissed, { type: "finished", current: enter })).toBe(dismissed);
  expect(transition(dismissed, { type: "still" }).phase).toBe("hidden");
  expect(transition(enter, { type: "still" }).phase).toBe("conversation");
  const idle = finish(transition(initialMotion, { type: "enter", variation: "hop" }));
  expect(transition(idle, { type: "gesture", variation: "sleep" }).phase).toBe("sleeping");
  expect(finish(transition(idle, { type: "move" })).phase).toBe("idle");
});
it("varies gestures without immediate repetition and uses bounded delays", () => {
  expect(pick(["nod", "blink"], "nod", 0)).toBe("blink");
  expect(idleGap("low", 0)).toBeGreaterThan(idleGap("high", 0));
  expect(idleGap("normal", 1)).toBe(17000);
  expect(springEase).toMatch(/^linear\(0,.*1\)$/);
});
it("shares a session limit between pages and games for one profile", () => {
  const session = createSchedules();
  const alex = session("alex");
  record(alex, 100, 500, "appeared");
  expect(eligible(session("alex"), 599)).toBe(false);
  expect(eligible(session("alex"), 600)).toBe(true);
  record(alex, 600, 500, "declined");
  expect(alex.nextAt).toBe(1600);
  record(alex, 1700, 500, "declined");
  expect(eligible(alex, 9000)).toBe(false);
  expect(eligible(session("sam"), 100)).toBe(true);
  for (let i = 0; i < 3; i++) record(session("sam"), i, 1, "appeared");
  expect(eligible(session("sam"), 9000)).toBe(false);
});
it("applies five activity levels without changing consent, storage, sound or reduced motion", () => {
  const p = {
    educationalHints: false,
    instructionalAnimations: false,
    animations: "reduced",
    microphone: false,
    freeText: false,
    aiConversations: false,
    sound: false,
    persistHistory: false,
    retentionDays: 7,
  } as Preferences;
  for (const mode of ["off", "quiet", "minimal", "coach", "friendly"] as Intensity[]) {
    const next = { ...p, ...settingsFor(mode, p) };
    expect(intensity(next)).toBe(mode);
    expect(next).toMatchObject(p);
    if (mode === "coach" || mode === "friendly" || mode === "quiet") {
      const custom = { ...next, ...settingsFor("custom", next) };
      expect(intensity(custom)).toBe("custom");
      expect(custom).toEqual({ ...next, preset: "custom" });
    }
  }
});
