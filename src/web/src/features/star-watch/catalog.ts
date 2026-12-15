import { extreme, pool, type Counts } from "./scoring";

// Durations are planning estimates for one short turn, not observed session times.
const regular = (id: string, title: string, skill: string, start: string,
  input = "Tap or keyboard", duration = "1–3 min") => ({
  id, title, skill, start, input, duration, ages: "7–12", href: "/play/" + id,
});

const focus = regular("focus", "Focus Find", "Visual search", "Odd one out");
const shapes = regular("shapes", "Shape Shop", "Shape properties", "Match the shadow");
const stopgo = regular("stopgo", "Stop and Go", "Wait for a cue", "Tap or wait");

export const games = [
  focus, shapes, stopgo,
  regular("memory", "Memory Garden", "Recall a sequence", "First blooms"),
  regular("logic", "Logic Lagoon", "Patterns", "What comes next?"),
  regular("math", "Pirate Math", "Arithmetic", "Gold coins"),
  regular("hands", "Both Hands", "Left and right sequences", "Side to side"),
  regular("pencil", "Pencil Path", "Trace a path", "Over the hill", "Drag or keyboard"),
  regular("kindness", "Kindness Table", "Social choices", "At the table"),
  regular("story", "Story Dock", "Story choices", "Pip and the Extra Cookie", "Tap or keyboard", "3–5 min"),
  { ...regular("pattern-lab", "Pip’s Pattern Lab", "Spatial matching", "Starter", "Tap, drag or keyboard", "2–5 min"),
    href: "/bonus/pattern-lab" },
  { ...regular("pips-math-puzzle", "Pips Math Puzzle", "Find sums", "Tiny Pips", "Tap or keyboard", "2–5 min"),
    href: "/bonus/pips-math-puzzle" },
];
export type Game = typeof games[number];

// Suggestions are invitations to practice. These illustrative rules never assign skill levels.
export function suggest(round: Counts, first?: Counts) {
  const { stars, moons } = pool([round], "whole");
  const prior = first && pool([first], "whole");
  const mixed = prior && stars > prior.stars && moons > prior.moons;
  if (extreme(round))
    return { game: shapes, reason: "Check the controls together, then choose a shape to match at your own pace." };
  if (mixed || moons >= 4)
    return { game: stopgo, reason: "Practice pausing to check the rule before choosing when to tap." };
  if (round.last.stars < round.first.stars)
    return { game: focus, reason: "Try a short picture search and look closely all the way to the last picture." };
  if (round.first.stars < 10 && round.last.stars < 10 && moons <= 2)
    return { game: shapes, reason: "Check the controls, then find a matching shape among a few choices." };
  return { game: shapes, reason: "Try matching a shape to its shadow, or choose a favorite game." };
}
