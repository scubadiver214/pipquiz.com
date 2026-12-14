import type { Preferences } from "./pipApi";
import { pipConfig } from "./pipConfig";

export type Intensity = "off" | "quiet" | "minimal" | "coach" | "friendly" | "custom";
export const modes = {
  off: ["Off", "Pip stays out of sight everywhere."],
  quiet: ["On Demand", "Pip waits for your child to ask."],
  minimal: ["Minimal", "Pip offers a clue only when your child may need help."],
  coach: ["Balanced", "Occasional encouragement and help at natural pauses."],
  friendly: ["Playful", "Extra expressions and friendly check-ins between activities."],
  custom: ["Custom", "Choose individual settings below."],
} as const;
export function intensity(p: Preferences): Intensity {
  if (!p.enabled) return "off";
  if (p.preset === "quiet") return "quiet";
  if (
    p.randomAppearances &&
    !p.achievementCelebrations &&
    !p.breakReminders &&
    !p.friendlyCheckIns &&
    p.frequency === "low"
  )
    return "minimal";
  return p.preset;
}

export function settingsFor(mode: Intensity, p: Preferences): Partial<Preferences> {
  if (mode === "off") return { enabled: false };
  if (mode === "custom") return { enabled: true, preset: "custom" };
  const preset = mode === "minimal" ? "custom" : mode;
  const playful = mode === "friendly";
  return {
    enabled: true,
    preset,
    educationalHints: p.educationalHints,
    instructionalAnimations: p.instructionalAnimations,
    randomAppearances: mode !== "quiet",
    friendlyCheckIns: playful,
    frequency: playful ? "normal" : "low",
    breakReminders: mode === "coach" || playful,
    achievementCelebrations: mode === "coach" || playful,
  };
}

export function newSchedule() {
  return { count: 0, nextAt: 0, dismissals: 0, breakShown: false, greeted: false, lastLine: "" };
}
export type Schedule = ReturnType<typeof newSchedule>;
export function eligible(s: Schedule, now: number) {
  return now >= s.nextAt && s.count < pipConfig.maxAppearances && s.dismissals < 2;
}
export function record(s: Schedule, now: number, gap: number, action: "appeared" | "declined" | "manual") {
  if (action === "appeared") s.count++;
  if (action === "declined") s.dismissals++;
  s.nextAt = Math.max(s.nextAt, now + gap * (1 + s.dismissals));
}
export function createSchedules() {
  const book = new Map<string, Schedule>();
  return (id: string) => {
    const current = book.get(id) ?? newSchedule();
    book.set(id, current);
    return current;
  };
}
