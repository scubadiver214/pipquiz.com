import { pipConfig } from "./pipConfig";
import { parseLesson, type Spec } from "./lessons/lessonSpec";

// The channel belongs to a single board. Its snapshot is never placed in browser storage.
export type GameEvent =
  | "GAME_STARTED"
  | "GAME_PAUSED"
  | "GAME_RESUMED"
  | "GAME_COMPLETED"
  | "QUESTION_PRESENTED"
  | "ANSWER_SUBMITTED"
  | "ANSWER_INCORRECT"
  | "ANSWER_CORRECT"
  | "REPEATED_INCORRECT_ANSWERS"
  | "HINT_REQUESTED"
  | "HINT_REPLAYED"
  | "USER_IDLE"
  | "USER_ACTIVE"
  | "LEVEL_COMPLETED"
  | "PERSONAL_BEST_ACHIEVED"
  | "DIFFICULTY_INCREASED"
  | "PUZZLE_PROGRESS_UPDATED"
  | "SESSION_DURATION_THRESHOLD"
  | "USER_EXITING_GAME";

export type Question = {
  id: string;
  prompt: string;
  hint: string;
  config?: unknown;
  example?: Spec;
};
export type Help = "clue" | "visual";
export type Assistance = { kind: Help; stage: "offered" | "accepted" | "declined" };

export type GameContext = {
  activity: string;
  category: string;
  objective: string;
  level: number;
  timed: boolean;
  sessionId?: string;
  question?: Question;
  phase: "opening" | "playing" | "paused" | "complete" | "exited";
  event: GameEvent;
  at: number;
  started: number;
  presented: number;
  lastInput: number;
  elapsed: number;
  attempts: number;
  misses: number;
  streak: number;
  rapid: boolean;
  recent: boolean[];
  successRate: number | null;
  hints: number;
  hintText?: string;
  interactions: Assistance[];
};

const objectives: Record<string, string> = {
  math: "Count and combine coins",
  sample: "Count pictures",
  focus: "Notice differences",
  shapes: "Compare shapes",
  logic: "Find a rule",
  pencil: "Trace a path",
  hands: "Follow a sequence",
  memory: "Recall a pattern",
  stopgo: "Listen and wait",
  kindness: "Understand feelings",
  story: "Follow a story",
  pips: "Group numbers",
  pattern: "Rotate and match tiles",
};

export function createGameEvents(activity: string, level = 1, clock = Date.now) {
  function initial(): GameContext {
    return {
      question: undefined,
      sessionId: undefined,
      activity,
      objective: objectives[activity] ?? "Explore a puzzle",
      level,
      category: ["math", "sample", "pips"].includes(activity)
        ? "numbers"
        : ["shapes", "logic", "pattern"].includes(activity)
          ? "reasoning"
          : ["story", "kindness"].includes(activity)
            ? "language"
            : "focus",
      timed: pipConfig.coaching.timed.some((id) => id === activity),
      phase: "opening",
      event: "GAME_STARTED",
      at: 0,
      started: 0,
      presented: 0,
      elapsed: 0,
      lastInput: 0,
      attempts: 0,
      misses: 0,
      streak: 0,
      rapid: false,
      recent: [],
      successRate: null,
      hints: 0,
      interactions: [],
    };
  }
  let current = initial();
  const subscribers = new Set<(context: GameContext) => void>();
  let lastMiss = 0;

  function publish(event: GameEvent, patch: Partial<GameContext> = {}) {
    const at = clock();
    const elapsed = current.phase === "playing" ? at - current.started : current.elapsed;
    current = { ...current, at, elapsed, ...patch, event };
    for (const subscriber of subscribers) subscriber(current);
  }
  function present(question: Question, hinted = false) {
    lastMiss = 0;
    const now = clock();
    // Keep only the public data needed by the arithmetic renderer.
    const config =
      activity === "math" && question.config && typeof question.config === "object"
        ? { count: Reflect.get(question.config, "count"), change: Reflect.get(question.config, "change") }
        : undefined;
    const example = parseLesson(question.example);
    publish("QUESTION_PRESENTED", {
      question: {
        id: question.id,
        prompt: question.prompt,
        hint: question.hint,
        config,
        example:
          example && (example.type === "addition" || example.type === "multiplication")
            ? { type: example.type, operands: [...example.operands] }
            : undefined,
      },
      presented: now,
      lastInput: now,
      attempts: 0,
      misses: 0,
      rapid: false,
      hints: hinted ? 1 : 0,
      hintText: undefined,
      interactions: [],
    });
  }
  return {
    snapshot: () => current,
    subscribe(callback: (context: GameContext) => void) {
      subscribers.add(callback);
      return () => {
        subscribers.delete(callback);
      };
    },
    start(
      question: Question,
      options: {
        sessionId?: string;
        level?: number;
        timed?: boolean;
        resumed?: boolean;
        hinted?: boolean;
      } = {},
    ) {
      const { resumed, hinted, ...game } = options;
      const now = clock();
      publish("GAME_STARTED", { ...initial(), ...game, started: now, lastInput: now, phase: "playing" });
      if (resumed) publish("GAME_RESUMED");
      else if (current.level > 1) publish("DIFFICULTY_INCREASED");
      present(question, hinted);
    },
    present,
    submit() {
      publish("ANSWER_SUBMITTED", { lastInput: clock() });
    },
    answer(correct: boolean, next?: Question | null) {
      const now = clock();
      const recent = [...current.recent.slice(-7), correct];
      const misses = correct ? 0 : current.misses + 1;
      publish(correct ? "ANSWER_CORRECT" : "ANSWER_INCORRECT", {
        attempts: current.attempts + 1,
        misses,
        recent,
        successRate: recent.filter(Boolean).length / recent.length,
        streak: correct ? current.streak + 1 : 0,
        rapid: misses > 1 && now - lastMiss < 1800,
        lastInput: now,
      });
      if (!correct) lastMiss = now;
      if (misses >= 2) publish("REPEATED_INCORRECT_ANSWERS");
      if (next && (correct || next.id !== current.question?.id)) present(next);
    },
    hint(text?: string) {
      publish("HINT_REQUESTED", { hints: current.hints + 1, hintText: text, lastInput: clock() });
    },
    replayHint(text?: string) {
      if (current.phase === "playing") publish("HINT_REPLAYED", { hintText: text, lastInput: clock() });
    },
    interact(action: Assistance) {
      publish("USER_ACTIVE", {
        interactions: [...current.interactions.slice(-5), action],
        lastInput: clock(),
      });
    },
    progress() {
      publish("PUZZLE_PROGRESS_UPDATED", { lastInput: clock() });
    },
    pause(paused: boolean) {
      if (paused && current.phase === "playing") publish("GAME_PAUSED", { phase: "paused" });
      if (!paused && current.phase === "paused") {
        const now = clock();
        publish("GAME_RESUMED", {
          phase: "playing",
          started: now - current.elapsed,
          presented: current.presented + now - current.at,
          lastInput: now,
        });
      }
    },
    signal(event: "USER_ACTIVE" | "USER_IDLE" | "SESSION_DURATION_THRESHOLD") {
      if (current.phase === "playing") publish(event, event === "USER_ACTIVE" ? { lastInput: clock() } : {});
    },
    complete(best = false) {
      publish("LEVEL_COMPLETED", { phase: "complete" });
      publish("GAME_COMPLETED");
      if (best) publish("PERSONAL_BEST_ACHIEVED");
    },
    exit() {
      publish("USER_EXITING_GAME", { phase: "exited", question: undefined, interactions: [] });
    },
  };
}

export type GameChannel = ReturnType<typeof createGameEvents>;
