import type { GameContext } from "./gameEvents";
import type { Preferences } from "./pipApi";

import { pipConfig } from "./pipConfig";
import { eligible, intensity, type Schedule } from "./interaction";

export const coachingLimits = { ...pipConfig.coaching, appearances: pipConfig.maxAppearances };
export type Offer = "encourage" | "slow" | "clue" | "visual" | "check" | "break" | "celebrate" | "friendly";
export function automaticAllowed(prefs: Preferences, still: boolean, now: number) {
  return (
    prefs.enabled &&
    prefs.randomAppearances &&
    prefs.preset !== "quiet" &&
    !still &&
    prefs.animations !== "reduced" &&
    !(Date.parse(prefs.dismissedUntil ?? "") > now)
  );
}

export function intervention(
  game: GameContext,
  prefs: Preferences,
  schedule: Schedule,
  still: boolean,
  now: number,
  limits = coachingLimits,
): Offer | null {
  if (!automaticAllowed(prefs, still, now) || !eligible(schedule, now)) return null;
  if (game.phase === "complete") {
    if (
      prefs.achievementCelebrations &&
      (game.event === "PERSONAL_BEST_ACHIEVED" || game.streak >= 3 || !prefs.friendlyCheckIns)
    )
      return "celebrate";
    return prefs.friendlyCheckIns ? "friendly" : null;
  }
  if (game.phase !== "playing" || game.timed || !game.question) return null;
  if (
    prefs.breakReminders &&
    !schedule.breakShown &&
    now - game.started >= limits.breakMs &&
    game.event === "SESSION_DURATION_THRESHOLD" &&
    now - game.lastInput >= 10_000
  )
    return "break";
  if (!prefs.educationalHints || game.interactions.length || game.hints) return null;
  if (game.event === "REPEATED_INCORRECT_ANSWERS") {
    if (game.misses >= limits.visualAt && prefs.instructionalAnimations && arithmetic(game)) return "visual";
    if (game.misses >= limits.clueAt) return "clue";
    if (game.misses >= limits.encourageAt) return game.rapid ? "slow" : "encourage";
  }
  if (
    intensity(prefs) !== "minimal" &&
    game.event === "USER_IDLE" &&
    (now - game.lastInput >= limits.idleMs ||
      (now - game.presented >= limits.slowMs && now - game.lastInput >= 10_000))
  )
    return "check";
  return null;
}

export function arithmetic(game: GameContext) {
  const config = game.question?.config;
  if (game.activity !== "math" || !config || typeof config !== "object") return null;
  const count = Reflect.get(config, "count"),
    change = Reflect.get(config, "change");
  if (
    !Number.isSafeInteger(count) ||
    !Number.isSafeInteger(change) ||
    count < 1 ||
    count > 20 ||
    count + change < 0 ||
    count + change > 20
  )
    return null;
  if (!change) return { type: "counting", operands: [count] };
  return { type: change > 0 ? "addition" : "subtraction", operands: [count, Math.abs(change)] };
}

export function helpSteps(game: GameContext, scout: boolean) {
  const math = arithmetic(game);
  const hint = game.question?.hint ?? "Look at the first part again.";
  if (!math) return [hint, "What do you notice first? Try just that part."];
  const [start, change] = math.operands;
  switch (math.type) {
    case "addition":
      return [
        "Adding means putting two groups together.",
        scout
          ? `Start at ${start}. What happens if you count on ${change} more?`
          : "Can you count the new coins after the first group?",
        "Point to the first group. Say how many there are. Keep counting as you tap each new coin.",
        start + change === 5
          ? "Try a different sum. Two and two make four. Now try yours!"
          : "Try a different sum. Two and three make five. Now try yours!",
      ];
    case "subtraction":
      return [
        "Subtracting means taking some away.",
        scout ? `Start at ${start}. Can you count back ${change} steps?` : "Which coins are still here?",
        "Touch each coin that goes away. Then count just the coins you kept.",
        start - change === 3
          ? "In a different group, five take away one leaves four."
          : "In a different group, five take away two leaves three.",
      ];
    default:
      return [
        "Say one number for each coin you touch.",
        "Where will you start so you touch each coin only once?",
        "Start on the left. Move right one coin at a time. The last number you say tells how many.",
        start === 3
          ? "Try a different group. Count two hands. One, two!"
          : "Try a different group. Count three fingers. One, two, three!",
      ];
  }
}
