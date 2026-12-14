export type Child = { id: string; name: string };
export type Preferences = {
  enabled: boolean;
  separate: boolean;
  zone: string;
  weekday: number;
  minute: number;
  children: string[];
};
export type Stats = {
  games: number;
  patterns: number;
  answers: number;
  solved: number;
  levels: number;
  correct: number;
  accuracy: number | null;
  seconds: number | null;
  active: number | null;
  timedGames: number;
  breaks: number;
  returns: number;
  abandoned: number;
  hints: number;
  withoutHints: number;
  clues: number;
  visuals: number;
  assisted: number;
  suggestions: number;
  encouragements: number;
  days: number;
  attemptsToSolve: number;
};
export type Report = {
  from: string;
  to: string;
  zone: string;
  partial: boolean;
  pipLimited: boolean;
  stats: Stats;
  previous: Stats | null;
  practice: string;
  games: {
    id: string;
    title: string;
    skill: { category: string; objective: string };
    stats: Stats;
    previous: Stats | null;
    level: number;
    highest: number;
    stars: number;
    lastPlayed: string;
  }[];
  weeks: { from: string; to: string; days: number; solved: number; hints: number }[];
  days: {
    day: string;
    answers: number;
    correct: number;
    solved: number;
    hints: number;
    active: number | null;
  }[];
  rewards: { day: string; name: string; kind: string }[];
  marks?: { activity: string; day: string; solved: number }[];
};
export type Summary = {
  saved: boolean;
  settings: Preferences;
  children: Child[];
  report: Report | null;
  today: string;
};

export function shift(day: string, delta: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function label(day: string) {
  return new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function duration(seconds: number | null) {
  if (seconds === null) return "—";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
    : minutes > 0
      ? minutes + "m " + (seconds % 60) + "s"
      : seconds + "s";
}

export function accuracy(stats: Stats) {
  return stats.accuracy === null ? "—" : stats.accuracy + "%";
}

export async function request(path: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch("/api/reports/" + path, {
    method: body === undefined ? "GET" : path === "settings" ? "PUT" : "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (response.status === 401 || response.status === 403) throw new Error("locked");
  if (response.status === 429) throw new Error("Please wait a minute and try again.");
  if (!response.ok)
    throw new Error(
      path === "test"
        ? "Check the saved profiles and allow a minute between tests."
        : "Please check your selection and try again.",
    );
  return response;
}
