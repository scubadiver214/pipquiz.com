import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Insights from "./Insights";
import { expect, test } from "vitest";
import { lanes, pivot, toCsv } from "./exportView";
import type { Report } from "./model";

const stats = {
  games: 1,
  patterns: 0,
  answers: 4,
  solved: 3,
  levels: 1,
  correct: 3,
  accuracy: 75,
  seconds: null,
  active: null,
  timedGames: 0,
  breaks: 0,
  returns: 0,
  abandoned: 0,
  hints: 1,
  withoutHints: 2,
  clues: 0,
  visuals: 0,
  assisted: 0,
  suggestions: 0,
  encouragements: 0,
  days: 2,
  attemptsToSolve: 3,
};

const report: Report = {
  from: "2026-12-01",
  to: "2026-12-14",
  zone: "UTC",
  partial: false,
  pipLimited: false,
  stats,
  previous: null,
  practice: "Try another round.",
  games: [
    {
      id: "math",
      title: "Pirate Math",
      skill: { category: "Mathematics", objective: "Count." },
      stats,
      previous: null,
      level: 1,
      highest: 1,
      stars: 2,
      lastPlayed: "2026-12-02",
    },
    {
      id: "focus",
      title: "Focus Find",
      skill: { category: "Attention", objective: "Look." },
      stats: { ...stats, solved: 1, answers: 2, correct: 1, accuracy: 50, hints: 0, days: 1 },
      previous: null,
      level: 1,
      highest: 1,
      stars: 1,
      lastPlayed: "2026-12-08",
    },
  ],
  weeks: [{ from: "2026-12-01", to: "2026-12-07", days: 2, solved: 3, hints: 1 }],
  days: [],
  rewards: [],
  marks: [
    { activity: "math", day: "2026-12-01", solved: 2 },
    { activity: "math", day: "2026-12-02", solved: 1 },
    { activity: "focus", day: "2026-12-08", solved: 1 },
  ],
};

test("timeline keeps one column per day until the range is long", () => {
  const rows = lanes(report);
  expect(rows.map((row) => row.title)).toEqual(["Focus Find", "Pirate Math"]);
  expect(rows[1].cells.map((item) => item.solved)).toEqual([2, 1, 0]);
});

test("a long range rolls the timeline up by week", () => {
  const marks = Array.from({ length: 22 }, (_, i) => ({
    activity: "math",
    day: `2026-11-${String(i + 1).padStart(2, "0")}`,
    solved: 1,
  }));
  const [row] = lanes({ ...report, marks });
  expect(row.cells.length).toBeLessThan(22);
  expect(row.cells[0].label.startsWith("Week of ")).toBe(true);
  expect(row.cells.reduce((sum, item) => sum + item.solved, 0)).toBe(22);
});

test("pivot groups games, skills, and weeks", () => {
  expect(pivot(report, "game").map((row) => [row.label, row.solved])).toEqual([
    ["Pirate Math", 3],
    ["Focus Find", 1],
  ]);
  const skill = pivot(report, "skill").find((row) => row.label === "Mathematics");
  expect(skill).toMatchObject({ solved: 3, accuracy: 75, days: null });
  expect(pivot(report, "week")).toEqual([
    { label: "2026-12-01 – 2026-12-07", solved: 3, answers: null, accuracy: null, hints: 1, days: 2 },
  ]);
});

test("csv keeps commas inside names and leaves out questions", () => {
  const named: Report = {
    ...report,
    games: [{ ...report.games[0], title: 'Pirate, "Math"' }],
  };
  const csv = toCsv(named);
  expect(csv).toContain('"Pirate, ""Math"""');
  expect(csv).not.toContain("Count.");
});

test("preview offers the plotted counts in a dated table and keeps classic unchanged", () => {
  const example = {
    ...report,
    days: [
      { day: "2026-12-01", answers: 4, correct: 3, solved: 3, hints: 1, active: null },
      { day: "2026-12-02", answers: 1, correct: 1, solved: 1, hints: 0, active: 40 },
    ],
  };
  const render = (nori: boolean) => renderToStaticMarkup(createElement(Insights, { report: example, nori }));
  const markup = render(true);
  expect(markup).toContain("<caption>2 days with play · UTC</caption>");
  expect(markup).toContain('<th scope="col">Puzzles solved</th>');
  expect(markup).toContain('<th scope="row">Dec 1, 2026</th><td>3</td>');
  expect(markup).toContain('<th scope="row">Dec 3, 2026</th><td>0</td>');
  expect(markup).not.toContain('<th scope="row">Dec 15, 2026</th>');
  expect(render(false)).not.toContain("<table");
});
