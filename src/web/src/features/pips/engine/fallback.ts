import type { DifficultyConfig } from "./rules";

// First row is the finale. The remaining rows are its feeders in order.
// Keep these independent of the random generator and verify before use.
export function fallback({ operation, tier }: DifficultyConfig): number[][] {
  if (operation === "multiply") {
    if (tier === "brainy")
      return [
        [10, 6, 42, 60, 40],
        [19, 3, 10, 83, 5, 2],
        [82, 2, 3, 32, 6, 59],
        [34, 23, 7, 42, 64, 6],
        [10, 60, 24, 84, 6, 30],
        [40, 69, 93, 10, 21, 4],
      ];
    return [
      [12, 96, 15, 20, 72, 8],
      [77, 12, 3, 27, 144, 85, 4, 136],
      [5, 127, 31, 96, 102, 8, 141, 12],
      [103, 88, 3, 15, 5, 35, 92, 49],
      [20, 10, 45, 2, 102, 57, 35, 100],
      [76, 60, 12, 7, 6, 72, 37, 96],
      [129, 8, 51, 35, 2, 47, 4, 41],
    ];
  }

  switch (tier) {
    case "tiny":
      return [
        [3, 5, 8],
        [8, 2, 1, 3],
        [2, 5, 9, 3],
        [1, 7, 8, 4],
      ];
    case "little":
      return [
        [6, 18, 12, 15],
        [13, 5, 6, 1],
        [8, 10, 14, 18],
        [12, 8, 9, 4],
        [5, 10, 9, 15],
      ];
    case "brainy":
      return [
        [8, 39, 13, 5, 29],
        [35, 8, 24, 1, 49, 7],
        [35, 39, 11, 34, 20, 5],
        [13, 41, 11, 2, 37, 16],
        [1, 21, 28, 36, 5, 4],
        [17, 12, 29, 15, 20, 40],
      ];
    case "master":
      return [
        [56, 27, 10, 85, 20, 65],
        [56, 38, 20, 36, 72, 57, 23, 91],
        [36, 54, 74, 6, 21, 67, 27, 78],
        [30, 1, 10, 71, 76, 9, 56, 92],
        [85, 69, 79, 32, 45, 2, 6, 50],
        [59, 67, 18, 20, 2, 97, 54, 45],
        [59, 37, 56, 12, 20, 65, 6, 100],
      ];
  }
}
