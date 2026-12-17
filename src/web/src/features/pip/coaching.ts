import type { GameContext } from "./gameEvents";
import type { Preferences } from "./pipApi";

import { pipConfig } from "./pipConfig";
import { eligible, intensity, type Schedule } from "./interaction";
import { parseLesson, type Spec } from "./lessons/lessonSpec";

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
    if (
      game.misses >= limits.visualAt &&
      prefs.instructionalAnimations &&
      (arithmetic(game) || game.question.example)
    )
      return "visual";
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

export function arithmetic(game: GameContext): Spec | null {
  const config = game.question?.config;
  if (game.activity !== "math" || !config || typeof config !== "object") return null;
  const count = Reflect.get(config, "count"),
    change = Reflect.get(config, "change");
  if (!Number.isSafeInteger(change)) return null;
  return parseLesson(
    change === 0
      ? { type: "counting", operands: [count] }
      : { type: change > 0 ? "addition" : "subtraction", operands: [count, Math.abs(change)] },
  );
}

// Every number in the worked example differs from the live result. The
// board keeps the answer choices and remains the only way to submit a turn.
export function workedExample({ type, operands: [a, b] }: Spec) {
  if (type === "counting") {
    const n = a === 3 ? 4 : 3;
    return {
      spec: { type, operands: [n] },
      text: `A different group. I touched each coin once and counted ${n} coins.`,
    };
  }
  if (type !== "addition" && type !== "subtraction") return null;
  const add = type === "addition";
  const live = add ? a + b : a - b;
  const parts = [1, 3, 4].includes(live) ? [2, 5, 7] : [1, 3, 4];
  const [first, second, result] = add ? parts : [parts[2], parts[1], parts[0]];
  return {
    spec: { type, operands: [first, second] },
    text: `A different example. ${first} ${add ? "plus" : "minus"} ${second} is ${result}. Now try yours!`,
  };
}

export function prefersVisual(game: GameContext, prefs: Preferences) {
  if (!prefs.enabled || !prefs.educationalHints || !prefs.instructionalAnimations) return false;
  const preference = prefs.preferredHelpByActivity
    ? prefs.preferredHelpByActivity[game.activity]
    : prefs.preferredHelp;
  return game.misses >= coachingLimits.visualAt || (prefs.persistHistory && preference === "visual");
}

function guide(game: GameContext, scout: boolean) {
  switch (game.activity) {
    case "focus":
      return "Start at the top. What do you notice as you look across each row?";
    case "memory":
      return "Which flower lit up first? Say the colors in order.";
    case "math":
      return "Which operation comes first? Work through one step at a time.";
    case "shapes":
      if (game.level === 2) return "How many sides does each shape add to your total?";
      if (game.level === 3) return "Which shapes can you find more than once?";
      return "How many corners does the shadow have, even when you turn it?";
    case "logic":
      if (game.level === 3) return "Which square can the boat reach without touching a rock?";
      return scout
        ? "How far do you jump from one number to the next?"
        : "Say the pattern aloud. Where does it start again?";
    case "hands":
      if (game.level === 2) return "Which side is last? Start there and move backward.";
      if (game.level === 3) return "Can you switch each side as you go?";
      return "Which side comes first? Say each side before you tap.";
    case "kindness":
      return "How would it feel to hear each choice?";
    case "story":
      return "Which detail in the story helps you decide?";
    case "pencil":
      return "Where does the path bend? Try tracing to that bend first.";
    case "stopgo":
      return "Read the words again. Do they ask you to tap or wait?";
    case "sample":
      return "Where can you start so you touch each picture only once?";
    case "pattern":
      return "Which way does the corner face? Try turning a tile to match.";
    case "pips":
      return game.question?.example?.type === "multiplication"
        ? "Use one tile for the number of groups and another for the size. What is the total?"
        : scout
          ? "Can the largest tile be made by adding two smaller tiles?"
          : "Start with one tile. Can you count on by another tile?";
    default:
      return "What do you notice first? Try just that part.";
  }
}

export function exampleClue({ type, operands: [a, b] }: Spec) {
  return type === "multiplication"
    ? `A different example. Make ${a} groups of ${b}. What is the total?`
    : `A different example. Start at ${a} and count on ${b} more.`;
}

export function helpSteps(game: GameContext, scout: boolean, interactive = true) {
  const math = arithmetic(game);
  const hint = game.question?.hint ?? "Look at the first part again.";
  if (!math) return [hint, guide(game, scout)];
  const [start, change] = math.operands;
  const example = workedExample(math)!.text;
  switch (math.type) {
    case "addition":
      return [
        "Adding means putting two groups together.",
        scout
          ? `Start at ${start}. What happens if you count on ${change} more?`
          : "Can you count the new coins after the first group?",
        interactive
          ? "A check mark shows which coins you tap."
          : "Count the first group. Keep counting as you point to each new coin.",
        example,
      ];
    case "subtraction":
      return [
        "Subtracting means taking some away.",
        scout ? `Start at ${start}. Can you count back ${change} steps?` : "Which coins are still here?",
        interactive
          ? "A ring shows which coins to take away."
          : "Point to the coins to take away. Count the ones you keep.",
        example,
      ];
    default:
      return [
        "Say one number for each coin you touch.",
        "Where will you start so you touch each coin only once?",
        "Start on the left. The last number you say tells how many.",
        example,
      ];
  }
}
