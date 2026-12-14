import { expect, it } from "vitest";
import { createGameEvents, type GameEvent } from "./gameEvents";
import {
  arithmetic,
  coachingLimits,
  helpSteps,
  intervention,
  prefersVisual,
  workedExample,
} from "./coaching";
import { parseLesson } from "./lessons/lessonSpec";
import { practiceAnswer } from "./lessons/practice";
import type { Preferences } from "./pipApi";
import { newSchedule } from "./interaction";
import { validatedTurn } from "./HttpPipMessageProvider";

const prefs: Preferences = {
  enabled: true,
  preset: "coach",
  randomAppearances: true,
  educationalHints: true,
  instructionalAnimations: true,
  friendlyCheckIns: false,
  breakReminders: true,
  gameRecommendations: true,
  achievementCelebrations: true,
  sound: false,
  narration: false,
  microphone: false,
  freeText: false,
  aiConversations: false,
  persistHistory: true,
  retentionDays: 30,
  preferredHelp: null,
  animations: "full",
  frequency: "low",
  dismissedUntil: null,
  recentStarterIds: [],
};
const item = {
  id: "first",
  prompt: "4 + 3 = ?",
  hint: "Count on.",
  config: { count: 4, change: 3, choices: ["private"] },
};
function scenario(activity = "math") {
  let now = 100;
  const channel = createGameEvents(activity, 1, () => now);
  const events: GameEvent[] = [];
  const unsubscribe = channel.subscribe((snapshot) => events.push(snapshot.event));
  channel.start(item);
  const snapshot = channel.snapshot;
  const schedule = newSchedule();
  const evaluate = (settings = prefs, still = false) =>
    intervention(snapshot(), settings, schedule, still, now);
  return {
    channel,
    snapshot,
    schedule,
    events,
    unsubscribe,
    evaluate,
    tick: (ms: number) => {
      now += ms;
    },
  };
}

it("publishes acknowledged outcomes once, strips choices and scopes state to the current board", () => {
  const { channel, snapshot, events, unsubscribe, tick } = scenario();
  expect(snapshot().question?.config).toEqual({ count: 4, change: 3 });
  tick(1000);
  channel.submit();
  channel.answer(false, item);
  channel.hint();
  channel.interact({ kind: "clue", stage: "accepted" });
  expect(snapshot()).toMatchObject({ elapsed: 1000, attempts: 1, misses: 1, hints: 1 });
  channel.submit();
  channel.answer(true, { ...item, id: "second" });
  expect(snapshot()).toMatchObject({ attempts: 0, misses: 0, hints: 0, interactions: [], successRate: 0.5 });
  channel.complete(true);
  channel.exit();
  expect(snapshot().question).toBeUndefined();
  unsubscribe();
  channel.start(item, { resumed: true });
  expect(snapshot()).toMatchObject({ streak: 0, recent: [], phase: "playing" });
  expect(events).toEqual([
    "GAME_STARTED",
    "QUESTION_PRESENTED",
    "ANSWER_SUBMITTED",
    "ANSWER_INCORRECT",
    "HINT_REQUESTED",
    "USER_ACTIVE",
    "ANSWER_SUBMITTED",
    "ANSWER_CORRECT",
    "QUESTION_PRESENTED",
    "LEVEL_COMPLETED",
    "GAME_COMPLETED",
    "PERSONAL_BEST_ACHIEVED",
    "USER_EXITING_GAME",
  ]);
});

it("escalates from encouragement to a clue and then an optional visual without a game solution", () => {
  const { channel, snapshot, tick, evaluate } = scenario();
  channel.answer(false);
  expect(evaluate()).toBeNull();
  tick(2200);
  channel.answer(false);
  expect(evaluate()).toBe("encourage");
  channel.answer(false);
  expect(evaluate()).toBe("clue");
  channel.answer(false);
  expect(evaluate()).toBe("visual");
  expect(evaluate({ ...prefs, instructionalAnimations: false })).toBe("clue");
  expect(arithmetic(snapshot())).toEqual({ type: "addition", operands: [4, 3] });
  const steps = helpSteps(snapshot(), true);
  expect(steps[0]).toMatch(/groups/);
  expect(steps[1]).toContain("4");
  expect(steps[2]).toMatch(/tap/);
  expect(helpSteps(snapshot(), true, false)[2]).not.toMatch(/tap/);
  expect(steps[3]).toContain("different");
  expect(steps.join(" ")).not.toMatch(/seven|\b7\b/i);
  channel.hint();
  expect(evaluate()).toBeNull();
});

it("respects parent choices, quiet time, rapid guesses, dismissal backoff and the session limit", () => {
  const { channel, evaluate, schedule, tick } = scenario();
  channel.answer(false);
  channel.answer(false);
  expect(evaluate()).toBe("slow");
  for (const setting of [
    { preset: "quiet" },
    { enabled: false },
    { randomAppearances: false },
    { animations: "reduced" },
    { educationalHints: false },
    { dismissedUntil: new Date(5000).toISOString() },
  ] as const)
    expect(evaluate({ ...prefs, ...setting })).toBeNull();
  expect(evaluate(prefs, true)).toBeNull();
  schedule.nextAt = 1100;
  expect(evaluate()).toBeNull();
  tick(1000);
  expect(evaluate()).toBe("slow");
  schedule.count = coachingLimits.appearances;
  expect(evaluate()).toBeNull();
  schedule.count = 0;
  schedule.dismissals = 2;
  expect(evaluate()).toBeNull();
});

it("excludes pauses from elapsed time and waits for an idle or break boundary", () => {
  const { channel, tick, evaluate, snapshot } = scenario();
  tick(2000);
  channel.pause(true);
  tick(900_000);
  channel.signal("USER_IDLE");
  expect(evaluate()).toBeNull();
  channel.pause(false);
  tick(58_000);
  channel.signal("USER_IDLE");
  expect(snapshot().elapsed).toBe(60_000);
  expect(evaluate()).toBe("check");
  channel.signal("USER_ACTIVE");
  expect(evaluate()).toBeNull();
  tick(840_000);
  channel.signal("SESSION_DURATION_THRESHOLD");
  expect(evaluate()).toBe("break");
  expect(evaluate({ ...prefs, breakReminders: false })).toBeNull();
});

it("defers a friendly check-in to a natural break without rolling on question entry", () => {
  const { channel, evaluate } = scenario();
  const friendly = { ...prefs, friendlyCheckIns: true };
  channel.start(item, { timed: true });
  expect(evaluate(friendly)).toBeNull();
  channel.answer(false);
  channel.answer(false);
  expect(evaluate(friendly)).toBeNull();
  channel.complete();
  expect(evaluate(friendly)).toBe("friendly");
  expect(evaluate()).toBe("celebrate");
  channel.start(item);
  expect(evaluate(friendly)).toBeNull();
  channel.answer(true, { ...item, id: "new" });
  expect(evaluate(friendly)).toBeNull();
  channel.complete(true);
  expect(evaluate()).toBe("celebrate");
});

it("rejects out-of-range games and unexpected server responses before rendering", () => {
  const { channel, snapshot } = scenario();
  for (const [count, change] of [
    [0, 2],
    [3, -4],
    [20, 1],
    [3.5, 1],
    [2, NaN],
  ]) {
    channel.present({ ...item, config: { count, change } });
    expect(arithmetic(snapshot())).toBeNull();
  }
  channel.present({ ...item, config: { count: 8, change: -3 } });
  const turn = {
    conversationId: "01234567-0123-0123-0123-0123456789ab",
    intent: "visualization",
    animation: "teaching",
    message: { id: "12345678-0123-0123-0123-0123456789ab", body: "Take some away." },
    instructionalVisualization: arithmetic(snapshot()),
    done: false,
    quickReplies: [],
    action: null,
  };
  expect(validatedTurn(turn).instructionalVisualization).toEqual({ type: "subtraction", operands: [8, 3] });
  for (const patch of [
    { intent: "execute" },
    { animation: "hidden" },
    { intent: "dismissal" },
    { intent: "conversation" },
    { instructionalVisualization: null },
    { instructionalVisualization: { type: "shape", operands: [2] } },
    { conversationId: "-".repeat(36) },
    { html: "<script>" },
    { message: { ...turn.message, href: "/other" } },
    { quickReplies: [{ id: "fact", label: "Fact", command: "other" }] },
    { quickReplies: Array(2).fill({ id: "fact", label: "Fact" }) },
    { action: { href: "https://example.com", label: "Go" } },
    { instructionalVisualization: { type: "addition", operands: [1, 2], html: "<div>" } },
    { instructionalVisualization: { type: "division", operands: [2, 0] } },
    { conversationId: "/other-profile" },
    { message: null },
  ])
    expect(() => validatedTurn({ ...turn, ...patch })).toThrow();
});

it("uses only validated examples that do not print the live answer, including zero", () => {
  const { channel, snapshot } = scenario();
  for (let count = 1; count <= 20; count++) {
    for (let change = -count; change <= 20 - count; change++) {
      channel.present({ ...item, config: { count, change } });
      const live = arithmetic(snapshot())!;
      const example = workedExample(live)!;
      expect(parseLesson(example.spec)).toEqual(example.spec);
      expect(example.spec.type).toBe(live.type);
      expect(practiceAnswer(example.spec)).not.toBe(String(count + change));
      expect(example.text.match(/\d+/g)).not.toContain(String(count + change));
    }
  }
});

it("applies learned suggestions to the right activity and respects current permissions", () => {
  const { snapshot } = scenario();
  const learned = { ...prefs, preferredHelpByActivity: { math: "visual" } } as const;
  expect(prefersVisual(snapshot(), learned)).toBe(true);
  expect(prefersVisual(snapshot(), { ...prefs, preferredHelp: "visual" })).toBe(true);
  const overrides: Partial<Preferences>[] = [
    { preferredHelp: "visual", preferredHelpByActivity: { shapes: "visual" } },
    { preferredHelpByActivity: {} },
    { enabled: false },
    { educationalHints: false },
    { instructionalAnimations: false },
    { persistHistory: false },
  ];
  for (const override of overrides)
    expect(prefersVisual(snapshot(), { ...learned, ...override })).toBe(false);
});

it("follows the catalog clue with a question suited to the activity and band", () => {
  for (const activity of [
    "sample",
    "focus",
    "logic",
    "shapes",
    "memory",
    "hands",
    "story",
    "stopgo",
    "kindness",
    "pencil",
    "pattern",
    "pips",
  ]) {
    const { snapshot } = scenario(activity);
    const [clue, guide] = helpSteps(snapshot(), false);
    expect(clue).toBe(item.hint);
    expect(guide).not.toContain("What do you notice first?");
    expect(guide).toContain("?");
  }
  expect(helpSteps(scenario("logic").snapshot(), true)[1]).toMatch(/number/);
});
