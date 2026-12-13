import { findValidAnswers, type PuzzleDefinition } from "./engine";

export type RoundState = {
  puzzle: PuzzleDefinition;
  index: number;
  phase: "playing" | "solved" | "completed";
  paused: boolean;
  wrong: string | null;
  attempts: number;
  hints: number;
  hintLevel: number;
  elapsedMs: number | null;
  runningSince: number | null;
};

export type PlayerMove =
  | { type: "choose"; index: number; id: string }
  | { type: "hint" | "next"; index: number }
  | { type: "pause" | "resume" };

export function startRound(puzzle: PuzzleDefinition, timed: boolean, now: number): RoundState {
  return {
    puzzle,
    index: 0,
    phase: "playing",
    paused: false,
    wrong: null,
    attempts: 0,
    hints: 0,
    hintLevel: 0,
    elapsedMs: timed ? 0 : null,
    runningSince: timed ? now : null,
  };
}

export function currentGroup({ puzzle, index }: RoundState) {
  return index === puzzle.groups.length ? puzzle.finale : puzzle.groups[index];
}

export function elapsed(round: RoundState, now: number) {
  if (round.elapsedMs === null) return null;
  return round.elapsedMs + Math.max(0, now - (round.runningSince ?? now));
}

// Stop the optional stopwatch for breaks and feedback. Time never affects scoring.
export function applyMove(state: RoundState, move: PlayerMove, now: number): RoundState {
  if (state.phase === "completed" || ("index" in move && move.index !== state.index)) return state;
  const start = state.elapsedMs === null ? null : now;
  switch (move.type) {
    case "pause":
      if (state.paused) return state;
      return { ...state, paused: true, elapsedMs: elapsed(state, now), runningSince: null };
    case "resume":
      if (!state.paused) return state;
      return { ...state, paused: false, runningSince: state.phase === "playing" ? start : null };
    case "next":
      if (state.paused || state.phase !== "solved") return state;
      return {
        ...state,
        index: state.index + 1,
        phase: "playing",
        hintLevel: 0,
        runningSince: start,
      };
    case "hint":
      if (state.paused || state.phase !== "playing" || state.hintLevel >= 3) return state;
      return { ...state, hints: state.hints + 1, hintLevel: state.hintLevel + 1, wrong: null };
    case "choose": {
      if (state.paused || state.phase !== "playing") return state;
      const group = currentGroup(state);
      if (!group.some((cell) => cell.id === move.id)) return state;
      const [solution] = findValidAnswers(group, state.puzzle.config.operation);
      const attempts = state.attempts + 1;
      if (solution.answer.id !== move.id) return { ...state, attempts, wrong: move.id };
      return {
        ...state,
        attempts,
        wrong: null,
        runningSince: null,
        elapsedMs: elapsed(state, now),
        phase: state.index === state.puzzle.groups.length ? "completed" : "solved",
      };
    }
  }
}

export type ScoreSummary = {
  correct: number;
  attempts: number;
  accuracy: number;
  hints: number;
  stars: number;
};

export function bonusStars(accuracy: number) {
  return 1 + Number(accuracy >= 0.6) + Number(accuracy >= 0.8);
}

export function scoreRound(round: RoundState): ScoreSummary {
  const { attempts, hints, index, phase } = round;
  const correct = index + Number(phase !== "playing");
  const accuracy = attempts ? correct / attempts : 0;
  const stars = phase === "completed" ? bonusStars(accuracy) : 0;
  return { correct, attempts, accuracy, stars, hints };
}
