import type { Question } from "../pip/gameEvents";
import { currentGroup, type RoundState } from "./round";

// Nine distinct totals for at most eight visible tiles. The example can
// never solve the current group, even in the finale. Keep the board local.
const products = [
  [2, 3],
  [2, 4],
  [2, 5],
  [3, 4],
  [3, 5],
  [3, 6],
  [4, 5],
  [4, 6],
  [5, 6],
];
const sums = Array.from({ length: 9 }, (_, i) => [1 + Math.floor(i / 2), 2 + Math.ceil(i / 2)]);

export const puzzleExamples = { add: sums, multiply: products };
export const puzzleClues = {
  add: "Try putting two small tiles together. Is that sum on another tile?",
  multiply: "Think of equal groups. Does any tile show that many altogether?",
};

export function groupQuestion(round: RoundState): Question {
  const add = round.puzzle.config.operation === "add";
  const values = new Set(currentGroup(round).map((tile) => tile.value));
  const operands = puzzleExamples[round.puzzle.config.operation].find(([a, b]) => !values.has(add ? a + b : a * b));
  return {
    id: round.puzzle.seed + "-" + round.index,
    prompt: add ? "Find a sum." : "Find a product.",
    hint: puzzleClues[round.puzzle.config.operation],
    example: operands && { type: add ? "addition" : "multiplication", operands },
  };
}
