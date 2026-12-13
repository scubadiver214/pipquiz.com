import { it, expect } from "vitest";
import { next } from "./engagement";
import { randomGap } from "./pipConfig";
const preferences = {
  preset: "friendly",
  educationalHints: true,
  instructionalAnimations: true,
  friendlyCheckIns: true,
  breakReminders: true,
  sound: false,
  narration: false,
  microphone: false,
  freeText: false,
  aiConversations: false,
  retentionDays: 30,
  preferredHelp: null,
  enabled: true,
  randomAppearances: true,
  gameRecommendations: true,
  achievementCelebrations: true,
  persistHistory: true,
  frequency: "normal",
  animations: "full",
  dismissedUntil: null,
  recentStarterIds: [],
} as const;
const base = {
  preferences: { ...preferences, recentStarterIds: [] },
  calm: false,
  reduced: false,
  path: "/hub",
  open: false,
  composing: false,
  now: 100000,
  lastInput: 0,
  lastAppearance: null,
  gap: randomGap("normal", 0),
  returning: true,
};
it("hides when no eligible child is active", () => {
  expect(next({ ...base, preferences: null }).mode).toBe("hidden");
  expect(next({ ...base, preferences: { ...base.preferences, enabled: false } }).mode).toBe("hidden");
});
it("holds unsolicited entrances but allows a manual conversation", () => {
  const hold = {
    ...base,
    preferences: { ...base.preferences, dismissedUntil: new Date(150000).toISOString() },
  };
  for (const state of [
    hold,
    { ...base, path: "/play/focus" },
    { ...base, path: "/account" },
    { ...base, count: 3 },
    { ...base, preferences: { ...base.preferences, friendlyCheckIns: false } },
    { ...base, open: true },
    { ...base, composing: true },
    { ...base, calm: true },
    { ...base, reduced: true },
    { ...base, preferences: { ...base.preferences, randomAppearances: false } },
  ])
    expect(next(state).mode).toBe("launcher");
  expect(next({ ...hold, manual: true }).mode).toBe("appear");
});
it("one entrance starts the random cooldown even if ignored", () => {
  expect(next(base).trigger).toBe("return");
  const after = { ...base, lastAppearance: base.now, returning: false };
  expect(next(after).mode).toBe("launcher");
  expect(next({ ...after, now: after.now + after.gap }).trigger).toBe("idle");
  expect(randomGap("low", 0)).toBe(720000);
  expect(randomGap("low", 1)).toBe(1200000);
});
