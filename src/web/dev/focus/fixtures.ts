import { score, slots } from "../../src/features/star-watch/scoring";
import type { Run, Setup } from "../../src/features/star-watch/history";

export const setup: Setup = {
  task: "Star Watch v1", scoring: "Scoring v1", band: "7–8", input: "Touch",
  device: "Tablet", language: "English", presentation: "Standard", zone: "America/Detroit",
};

export const profiles = {
  ava: { name: "Ava", age: 8, color: "#74ddd4", hat: "bow" },
  sam: { name: "Sam", age: 7, color: "#ffd23f", hat: "hat-captain" },
  leo: { name: "Leo", age: 10, color: "#b1a4ff", hat: "crown" },
} as const;
export type Id = keyof typeof profiles;
export const ids = Object.keys(profiles) as Id[];
export const eligible = (id: Id) => profiles[id].age >= 7 && profiles[id].age <= 8;

// Reconstructed halves. Each row gives star hits and moon taps in each half.
// Turns below are synthetic presses. Neither the parent nor the child enters scores.
type Split = [number, number, number, number];
export const timeline: [string, Split | "interrupted"][] = [
  ["2026-09-01", [8, 1, 5, 1]],
  ["2026-09-04", [8, 1, 7, 2]],
  ["2026-09-07", [8, 0, 6, 1]],
  ["2026-09-14", [9, 1, 7, 2]],
  ["2026-09-21", [8, 1, 6, 1]],
  ["2026-09-28", "interrupted"],
  ["2026-10-05", [8, 1, 8, 1]],
  ["2026-10-12", [9, 1, 8, 1]],
  ["2026-10-19", [8, 1, 8, 0]],
  ["2026-10-26", [9, 1, 9, 2]],
];

export function presses(split: Split) {
  const remaining = [...split];
  return slots.map((shape, index) => {
    const position = (index < 20 ? 0 : 2) + (shape === "star" ? 0 : 1);
    return remaining[position]-- > 0;
  });
}

// This reference never enters the runner's history or eligibility checks.
export const sample: Run[] = timeline.map(([day, split]) => ({
  id: "sample/" + day, child: "sam", day, setup, form: "A",
  ...split === "interrupted" ? score([], split) : score(presses(split)),
}));
