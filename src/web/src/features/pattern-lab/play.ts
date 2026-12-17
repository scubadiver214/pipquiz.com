import {
  demonstrate,
  emptyBoard,
  example,
  generate,
  helpfulMove,
  matches,
  place,
  solved,
  turn,
  type Board,
  type Puzzle,
} from "./engine";

export type Run = {
  seed: number;
  tier: number;
  timed: boolean;
  elapsedMs: number;
  board: Board;
  moves: number;
  hints: number;
  turned: boolean;
};

export function start(puzzle: Puzzle, timed = false): Run {
  return {
    seed: puzzle.seed,
    tier: puzzle.tier,
    timed,
    elapsedMs: 0,
    board: emptyBoard(puzzle),
    moves: 0,
    hints: 0,
    turned: false,
  };
}

export type Play = {
  run: Run;
  puzzle: Puzzle;
  history: Board[];
  selected: number;
  level: number;
  message: string;
  showingHint?: boolean;
  complete: boolean;
  motion?: { tile: number; kind: "right" | "left" | "snap" };
};

export function setup(run: Run): Play {
  const puzzle = run.seed ? generate(run.tier, run.seed) : example;
  return {
    puzzle,
    run,
    selected: -1,
    history: [],
    level: 0,
    message: "",
    complete: solved(puzzle, run.board),
  };
}

export type Move =
  | { type: "select"; tile: number }
  | { type: "drop"; tile: number; slot: number }
  | { type: "turn"; direction: 1 | -1 }
  | { type: "reset" | "undo" | "hint" | "cancel" };

export const patternCoachClue = "Find a corner in the target. Which tile could turn to fit it?";

export function patternClue(level: number, slot: number, tile: number) {
  if (level === 0) return `Look at spot ${slot + 1} in the target.`;
  if (level === 1) return `Try tile ${tile + 1} in spot ${slot + 1}.`;
  return `Pip matched spot ${slot + 1}. Your turn!`;
}

export function apply(play: Play, action: Move): Play {
  if (play.complete) return play;
  const { run, puzzle, history } = play;
  const { board } = run;
  let next = board;
  let selected = play.selected;
  let hints = run.hints;
  let motion: Play["motion"];
  let message = "";
  switch (action.type) {
    case "cancel":
      return { ...play, showingHint: false, selected: -1, message: "Choose a tile to keep going." };
    case "select":
      if (!board[action.tile]) return play;
      return { ...play, showingHint: false, selected: selected === action.tile ? -1 : action.tile, message: "" };
    case "drop":
      next = place(board, action.tile, action.slot);
      if (next === board) return play;
      motion = { tile: action.tile, kind: "snap" };
      selected = action.slot === -1 ? -1 : action.tile;
      if (action.slot !== -1 && !matches(puzzle, next, action.slot))
        message = "Try turning this tile or moving it to another spot.";
      break;
    case "turn":
      motion = { tile: selected, kind: action.direction === 1 ? "right" : "left" };
      next = turn(board, selected, action.direction);
      if (next === board) return play;
      break;
    case "undo":
      if (!history.length) return play;
      next = history[history.length - 1];
      selected = -1;
      break;
    case "reset":
      next = emptyBoard(puzzle);
      selected = -1;
      break;
    case "hint": {
      const hint = helpfulMove(puzzle, board);
      if (!hint) return play;
      hints++;
      if (play.level < 2)
        return {
          ...play,
          run: { ...run, hints },
          selected: play.level === 1 ? hint.tile : -1,
          level: play.level + 1,
          showingHint: true,
          message: patternClue(play.level, hint.slot, hint.tile),
        };
      next = demonstrate(board, hint);
      motion = { tile: hint.tile, kind: "snap" };
      selected = -1;
      message = patternClue(play.level, hint.slot, hint.tile);
      break;
    }
  }
  return {
    ...play,
    selected,
    motion,
    showingHint: action.type === "hint",
    level: 0,
    message,
    complete: solved(puzzle, next),
    history: action.type === "undo" ? history.slice(0, -1) : [...history.slice(-39), board],
    run: { ...run, board: next, hints, moves: run.moves + 1, turned: run.turned || action.type === "turn" },
  };
}

export function instructions(play: Play): string {
  const { run, selected, message } = play;
  if (run.seed === 0) {
    if (!matches(example, run.board, 0)) {
      if (selected !== 0)
        return run.board[0].slot === -1
          ? "Tap tile 1 in the tray. Look for two red circles."
          : "Select tile 1 with the red circles.";
      if (run.board[0].turns !== 0) return "Turn tile 1 until the circles are on top.";
      return "Tap spot 1 on the left to place your tile.";
    }
    if (selected !== 1) {
      if (run.board[1].slot !== -1 && selected === 0) return "Tap tile 1 again to let go.";
      return "Now select tile 2 with the blue arrows.";
    }
    if (run.board[1].turns !== 1) return "Turn right until the arrows point to the right.";
    return "Tap spot 2 to finish the pattern!";
  }
  if (message) return message;
  return selected < 0
    ? "Pick a tile and match the target."
    : `Tile ${selected + 1} selected. Turn it or choose a spot.`;
}

export function clockText(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
