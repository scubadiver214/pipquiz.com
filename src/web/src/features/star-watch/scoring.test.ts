import { describe, expect, test } from "vitest";
import { shift } from "../reports/model";
import { analyze, compare, daysApart, nextDate, seriesFor, summary, type Completed, type Run } from "./history";
import { difference, percent, pool, reasons, score, slots, type Exclusion } from "./scoring";
import { suggest } from "./catalog";

const setup = {
  task: "v1", scoring: "v1", band: "6–8", device: "Tablet", input: "Touch",
  language: "English", presentation: "Standard", zone: "America/Detroit",
};
const start = "2026-09-01";
const day = (n: number) => shift(start, n - 1);
function round(n: number, stars = 8, moons = 1): Completed {
  return { child: "a", id: "run" + n, form: "A", day: day(n), setup,
    counts: { first: { stars, moons }, last: { stars, moons } } };
}
const history = (...dates: number[]) => dates.map(n => round(n));
function stop(n: number): Run {
  return { child: "a", id: "stop" + n, form: "A", day: day(n), setup, excluded: "stopped" };
}

describe("fixed opportunities", () => {
  test("the two halves have ten of each shape and score independently", () => {
    expect(slots).toHaveLength(40);
    for (const half of [slots.slice(0, 20), slots.slice(20)]) {
      expect(half.filter(s => s === "moon")).toHaveLength(10);
      expect(half.filter(s => s === "star")).toHaveLength(10);
    }
    const presses = slots.map((shape, i) => i < 20 ? shape === "star" : shape === "moon");
    expect(score(presses)).toEqual({ counts: { first: { stars: 10, moons: 0 }, last: { stars: 0, moons: 10 } } });
  });

  test.each(Object.keys(reasons) as Exclusion[])("%s carries no score", reason => {
    expect(score(slots.map(() => true), reason)).toEqual({ excluded: reason });
  });

  test("rejects missing, malformed or extra slots", () => {
    for (const input of [Array(39).fill(false), Array(41).fill(true), Array(40), Array(40).fill(1)])
      expect(score(input)).toEqual({ excluded: "incomplete" });
  });

  test.each([true, false])("retains an extreme round but suppresses its comparison (%s)", value => {
    const result = score(slots.map(() => value));
    if (!("counts" in result)) throw Error("Extreme rounds are valid");
    const count = value ? 20 : 0;
    expect(pool([result.counts], "whole")).toEqual({ stars: count, moons: count, outOf: 20 });
    const runs = history(1, 4, 7, 14, 21, 28);
    runs[1].counts = result.counts;
    const report = analyze(runs, day(28));
    expect(compare(report.single!, "whole").checkInput).toBe(false);
    expect(compare(report.grouped!, "last").checkInput).toBe(true);
    runs[5].counts = result.counts;
    expect(summary("Sam", report.single!, "whole")).toContain("Check the controls");
  });

  test("pools counts before rounding and reports both directions neutrally", () => {
    expect(percent(26, 30)).toBe("86.7%");
    expect(difference(1, 30)).toBe("+3.3 percentage points");
    expect(difference(-1, 30)).toBe("−3.3 percentage points");
    expect(difference(0, 60)).toBe("0 percentage points");
    const text = (end: Completed) => summary("Sam", { start: [round(1)], end: [end] }, "whole");
    expect(text(round(7))).toContain("16 stars and tapped 2 moons both times");
    expect(text(round(7, 7, 2))).toBe("Sam caught 2 fewer stars and tapped 2 more moons.");
    expect(text(round(7, 9, 2))).toBe("Sam caught more stars and also tapped more moons.");
  });
});

describe("eligibility and comparison dates", () => {
  test("the first completed run is the anchor, even after an interruption or a missed early window", () => {
    const first = round(2);
    const log = [stop(1), first, stop(4), ...history(10, 16, 23, 30, 37)];
    expect(analyze(log.slice(0, 1), day(1)).baseline).toBeUndefined();
    expect(analyze(log.slice(0, 2), day(2)).single).toBeNull();
    const report = analyze(log, day(37));
    expect(report.baseline).toBe(first);
    expect(report.grouped).toBeNull();
    expect(report.single?.start).toEqual([first]);
  });

  test("day 14 counts, day 15 does not, and the two groups never overlap", () => {
    const log = history(1, 4, 7, 14, 21, 28);
    expect(analyze(log.slice(0, 5), day(21)).grouped).toBeNull();
    expect(analyze(log, day(28)).grouped).toEqual({ start: log.slice(0, 3), end: log.slice(3) });
    expect(analyze(history(1, 4, 14, 21, 28, 35), day(35)).grouped).toBeTruthy();
    expect(analyze(history(1, 4, 15, 22, 29, 36), day(36)).grouped).toBeNull();
  });

  test("the latest three must all fall within 35 local dates. Old history survives staleness", () => {
    const log = history(1, 4, 7, 14, 21, 28, 35);
    expect(analyze(log, day(55)).grouped?.end).toEqual(log.slice(-3));
    expect(analyze(log, day(56)).grouped).toBeNull();
    expect(analyze(log, day(69)).single).toBeTruthy();
    expect(analyze(log, day(70))).toMatchObject({ single: null, stale: true, baseline: log[0], valid: log });
    expect(daysApart("2026-10-30", "2026-11-02")).toBe(3);
  });

  test("at most two early extras, then weekly. Failed measured starts cost that day only", () => {
    const next = (runs: Run[], today: number) => nextDate(runs, "a", setup, day(today));
    expect(next([stop(1)], 1)).toBe(day(2));
    expect(next(history(1), 1)).toBe(day(3));
    expect(next(history(1, 4), 4)).toBe(day(6));
    expect(next(history(1, 4, 7), 7)).toBe(day(14));
    expect(next([round(1), stop(3)], 3)).toBe(day(4));
    expect(next(history(1, 12), 12)).toBe(day(14));
    expect(next(history(1, 12), 15)).toBe(day(19));
    expect(next(history(1, 13), 13)).toBe(day(20));
    expect(next([...history(1, 4, 7), stop(14)], 14)).toBe(day(15));
  });

  test("each setup dimension partitions history. An equivalent form does not", () => {
    const first = round(1);
    const next = { ...round(4), form: "B" };
    const sibling = { ...round(2), child: "b" };
    expect(seriesFor([first, sibling, next], "a")).toEqual([[first, next]]);
    for (const dimension of Object.keys(setup)) {
      const changed = { ...next, setup: { ...setup, [dimension]: "new" } };
      expect(seriesFor([first, sibling, changed, round(7)], "a")).toEqual([[first], [changed], [round(7)]]);
      expect(nextDate([first], "a", changed.setup, day(1))).toBe(day(2));
      expect(nextDate([first], "b", changed.setup, day(1))).toBe(day(1));
    }
  });

  test("recommendations use observed matching and cue mechanics only", () => {
    const first = { first: { stars: 8, moons: 1 }, last: { stars: 5, moons: 1 } };
    expect(suggest(first).game.href).toBe("/play/focus");
    expect(suggest(round(2, 9, 2).counts, first).game.href).toBe("/play/stopgo");
    expect(suggest(round(2, 6, 0).counts).game.href).toBe("/play/shapes");
  });
});
