import { shift } from "../reports/model";
import { extreme, pool, type Counts, type Period, type Result } from "./scoring";

export type Setup = {
  task: string;
  scoring: string;
  band: string;
  input: string;
  device: string;
  language: string;
  presentation: string;
  zone: string;
};
export type Run = {
  id: string;
  child: string;
  day: string;
  setup: Setup;
  form: string;
} & Result;
export type Completed = Run & { counts: Counts };

export function completed(run: Run): run is Completed {
  return "counts" in run;
}

export function sameSetup(a: Setup, b: Setup) {
  return (Object.keys(a) as (keyof Setup)[]).every((key) => a[key] === b[key]);
}

// An append-only log. A new setup starts a new section even if a prior setup returns.
export function seriesFor(log: readonly Run[], child: string) {
  const series: Run[][] = [];
  for (const run of log) {
    if (run.child !== child) continue;
    const current = series.at(-1);
    if (!current || !sameSetup(current[0].setup, run.setup)) series.push([run]);
    else current.push(run);
  }
  return series;
}

// Dates are already calendar dates at issue in the series zone. No elapsed-hour arithmetic.
export function nextDate(log: readonly Run[], child: string, setup: Setup, today: string) {
  const current = seriesFor(log, child).at(-1) ?? [];
  const latestStart = current.at(-1);
  const valid = current.filter(completed);
  const last = valid.at(-1);
  const tomorrow = latestStart ? shift(latestStart.day, 1) : today;
  if (!last || !sameSetup(last.setup, setup)) return tomorrow;
  const earlyEnd = shift(valid[0].day, 13);
  const earliest = shift(last.day, 2);
  const early = valid.length < 3 && [earliest, today, tomorrow].every(day => day <= earlyEnd);
  const due = early ? earliest : shift(last.day, 7);
  return due > tomorrow ? due : tomorrow;
}

export const daysApart = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;

export function analyze(series: readonly Run[], today: string) {
  const valid = series.filter(completed);
  const baseline = valid[0];
  const latest = valid.at(-1);
  const since = shift(today, -34);
  const stale = !!latest && latest.day < since;
  const early = valid.slice(0, 3);
  const recent = valid.slice(3).filter(run => run.day >= since).slice(-3);
  const grouped = early.length === 3 && early[2].day <= shift(baseline.day, 13) && recent.length === 3;
  return {
    baseline, latest, stale, valid,
    single: valid.length > 1 && !stale ? { start: [baseline], end: [valid[valid.length - 1]] } : null,
    grouped: grouped ? { start: early, end: recent } : null,
  };
}

export type Comparison = { start: Completed[]; end: Completed[] };

export function compare(groups: Comparison, period: Period) {
  const aggregate = (group: Completed[]) => pool(group.map(run => run.counts), period);
  const start = aggregate(groups.start);
  const end = aggregate(groups.end);
  const checkInput = [...groups.start, ...groups.end].some(run => extreme(run.counts));
  return { start, end, checkInput };
}

export function summary(name: string, groups: Comparison, period: Period) {
  const { start, end, checkInput } = compare(groups, period);
  if (checkInput) return "Every shape or no shapes were tapped in a round. Check the controls and instructions together.";
  const stars = end.stars - start.stars;
  const moons = end.moons - start.moons;
  if (stars > 0 && moons > 0) return name + " caught more stars and also tapped more moons.";
  if (!stars && !moons)
    return name + " caught " + end.stars + " stars and tapped " + end.moons + " moons both times.";
  const catches = stars ? Math.abs(stars) + (stars > 0 ? " more" : " fewer") : "the same number of";
  const taps = moons ? Math.abs(moons) + (moons > 0 ? " more" : " fewer") : "the same number of";
  const change = name + " caught " + catches + " stars and tapped " + taps + " moons.";
  if (groups.start.length === 3 && period === "whole" && stars > 0) {
    const halves = compare(groups, "last");
    const extra = halves.end.stars - halves.start.stars;
    if (extra > 0 && extra <= stars) return change + " " + extra + " of the extra catches came in the last 45 seconds.";
  }
  return change;
}
