import type { Report } from "./model";

export type PivotBy = "game" | "skill" | "week";
export type PivotRow = {
  label: string;
  solved: number;
  answers: number | null;
  accuracy: number | null;
  hints: number;
  days: number | null;
};
export type Lane = {
  id: string;
  title: string;
  cells: { key: string; label: string; solved: number }[];
};

function weekStart(day: string) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

export function lanes(report: Report): Lane[] {
  const marks = report.marks ?? [];
  const titles = new Map(report.games.map((game) => [game.id, game.title]));
  const days = [...new Set(marks.map((mark) => mark.day))].sort();
  const weekly = days.length > 21;
  const keys = weekly ? [...new Set(days.map(weekStart))].sort() : days;
  return [...new Set(marks.map((mark) => mark.activity))]
    .sort((a, b) => (titles.get(a) ?? a).localeCompare(titles.get(b) ?? b))
    .map((id) => ({
      id,
      title: titles.get(id) ?? id,
      cells: keys.map((key) => ({
        key,
        label: weekly ? "Week of " + key : key,
        solved: marks
          .filter((mark) => mark.activity === id && (weekly ? weekStart(mark.day) === key : mark.day === key))
          .reduce((sum, mark) => sum + mark.solved, 0),
      })),
    }));
}

export function pivot(report: Report, by: PivotBy): PivotRow[] {
  if (by === "week") {
    return [...report.weeks].reverse().map((week) => ({
      label: week.from + " – " + week.to,
      solved: week.solved,
      answers: null,
      accuracy: null,
      hints: week.hints,
      days: week.days,
    }));
  }
  if (by === "game") {
    return report.games.map((game) => ({
      label: game.title,
      solved: game.stats.solved,
      answers: game.stats.answers,
      accuracy: game.stats.accuracy,
      hints: game.stats.hints,
      days: game.stats.days,
    }));
  }
  const groups = new Map<string, Report["games"]>();
  for (const game of report.games) {
    const name = game.skill.category;
    groups.set(name, [...(groups.get(name) ?? []), game]);
  }
  return [...groups].map(([label, games]) => {
    const answers = games.reduce((sum, game) => sum + game.stats.answers, 0);
    const correct = games.reduce((sum, game) => sum + game.stats.correct, 0);
    return {
      label,
      solved: games.reduce((sum, game) => sum + game.stats.solved, 0),
      answers,
      accuracy: answers === 0 ? null : Math.round((100 * correct) / answers),
      hints: games.reduce((sum, game) => sum + game.stats.hints, 0),
      days: null,
    };
  });
}

function cell(value: string | number | null) {
  const text = value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function line(values: (string | number | null)[]) {
  return values.map(cell).join(",");
}

export function toCsv(report: Report) {
  const rows = [
    line(["section", "name", "solved", "answers", "accuracy", "hints", "days", "date"]),
    ...pivot(report, "game").map((row) =>
      line(["game", row.label, row.solved, row.answers, row.accuracy, row.hints, row.days, ""]),
    ),
    ...pivot(report, "skill").map((row) =>
      line(["skill", row.label, row.solved, row.answers, row.accuracy, row.hints, row.days, ""]),
    ),
    ...report.days.map((day) => line(["day", "", day.solved, day.answers, "", day.hints, "", day.day])),
    ...(report.marks ?? []).map((mark) => line(["practice", mark.activity, mark.solved, "", "", "", "", mark.day])),
  ];
  return rows.join("\n") + "\n";
}
