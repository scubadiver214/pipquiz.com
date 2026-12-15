import { readFileSync, existsSync } from "node:fs";
import { expect, test } from "vitest";
import { games } from "../../src/features/star-watch/catalog";
import { presses, sample } from "./fixtures";
import { compare, completed, summary } from "../../src/features/star-watch/history";
import { pool } from "../../src/features/star-watch/scoring";
import { family, initial, resume, status, type Action, type Family } from "./family";

const sam = "sam" as const;
function apply(state: Family, ...actions: Action[]) {
  return actions.reduce(family, state);
}
const parent = apply(initial, { type: "signup" },
  { type: "parent", page: "add" }, { type: "save", id: "ava" },
  { type: "parent", page: "account" }, { type: "parent", page: "add" }, { type: "save", id: sam });
const practiceOutcome = { presses: [true, false, false, true, true, false], input: "Touch" as const };
function begin(state: Family) {
  return apply(state, { type: "start", id: sam }, { type: "handoff", id: sam },
    { type: "ready", id: sam }, { type: "practice", id: sam }, { type: "finish", id: sam, outcome: practiceOutcome }, { type: "begin", id: sam });
}
function back(state: Family) {
  return apply(state, { type: "gate" }, { type: "unlock", code: "2468" });
}
const active = begin(parent);
const finish = { type: "finish" as const, id: sam, outcome: { presses: presses([8, 1, 5, 1]), input: "Touch" as const } };
const saved = back(family(active, finish));

test("a save gives one named invitation. A deferred sibling survives later saves and refresh", () => {
  expect(parent.screen).toEqual({ page: "invite", id: sam });
  expect(parent.children).toEqual({ ava: "pending", sam: "pending" });
  const reopened = family(resume(parent), { type: "parent", page: "add" });
  expect(family(reopened, { type: "save", id: "ava" })).toBe(reopened);
  const younger = family(reopened, { type: "save", id: "leo" });
  expect(status(younger, "leo").ready).toBe(false);
  expect(family(younger, { type: "start", id: "leo" })).toBe(younger);
  expect(family(younger, { type: "play", id: "leo" }).screen).toMatchObject({ step: "games" });
});

test("no result from parent, preview, warm-up, premature end or wrong-profile actions", () => {
  const preview = apply(parent, { type: "start", id: sam }, { type: "preview", id: sam });
  for (const state of [parent, preview]) expect(family(state, finish)).toBe(state);
  const handoff = apply(preview, { type: "start", id: sam }, { type: "handoff", id: sam });
  const practice = apply(handoff, { type: "ready", id: sam }, { type: "practice", id: sam });
  expect(family(handoff, { type: "begin", id: sam })).toBe(handoff);
  expect(family(practice, finish).runs).toHaveLength(0);
  expect(back(practice).runs).toHaveLength(0);
  expect(status(back(practice), sam).ready).toBe(true);
  expect(active.screen).toMatchObject({ page: "child", step: "round", id: sam });
  const blocked = apply(active, { type: "report", id: sam }, { type: "gate" }, { type: "play", id: "ava" },
    { ...finish, id: "ava" }, { type: "unlock", code: "2468" }, { type: "reset" });
  expect(blocked).toBe(active);
  expect(blocked.runs).toHaveLength(0);
});

test("interruption, help and repeated submissions cannot save or replace a starting score", () => {
  for (const failed of [resume(active), family(active, { ...finish, outcome: { reason: "help" } })]) {
    expect(failed.runs[0]).toHaveProperty("excluded");
    expect(failed.runs[0]).not.toHaveProperty("counts");
    expect(status(failed, sam).ready).toBe(false);
    expect(family(failed, finish)).toBe(failed);
    const retry = begin(family(back(failed), { type: "advance", id: sam }));
    expect(status(family(retry, finish), sam).baseline.day).toBe("2026-09-02");
  }
  const next = begin(family(saved, { type: "advance", id: sam }));
  const failed = family(next, { ...finish, outcome: { reason: "break" } });
  expect(status(failed, sam).baseline).toBe(saved.runs[0]);
  expect(status(failed, sam).single).toBeNull();
  expect(status(failed, "ava").ready).toBe(true);
});

test("ordinary practice never starts a series or changes scores and sibling histories stay separate", () => {
  for (const state of [parent, saved]) {
    const game = apply(state, { type: "play", id: sam }, { type: "choose", id: sam, game: games[5] },
      { type: "game", id: sam }, finish);
    expect(game.practice).toHaveLength(1);
    expect(game.runs).toBe(state.runs);
  }
  const ava = apply(saved, { type: "start", id: "ava" }, { type: "handoff", id: "ava" },
    { type: "ready", id: "ava" }, { type: "practice", id: "ava" }, { type: "finish", id: "ava", outcome: practiceOutcome }, { type: "begin", id: "ava" },
    { ...finish, id: "ava" });
  expect(status(ava, sam).baseline).toBe(saved.runs[0]);
  expect(status(ava, "ava").baseline.id).toBe("ava/2026-09-01");
  expect(status(ava, "ava").single).toBeNull();
});

test("turning off reminders suppresses invitations, preserves prior results and requires fresh authorization", () => {
  const off = family(saved, { type: "reminders", id: sam, enabled: false });
  expect(status(off, sam).available).toBe(false);
  expect(status(off, sam).baseline).toBe(saved.runs[0]);
  expect(family(off, { type: "start", id: sam })).toBe(off);
  const again = family(off, { type: "reminders", id: sam, enabled: true });
  expect(status(again, sam).permission).toBe("pending");
  expect(family(again, { type: "handoff", id: sam })).toBe(again);
});

test("the published chronological series, halves and independent comparisons all reconcile", () => {
  const replay = { ...saved, runs: sample, day: "2026-10-26" };
  const { series, baseline, single, grouped } = status(replay, sam);
  expect(baseline).toBe(sample[0]);
  expect(status(replay, "ava").series).toEqual([]);
  expect(series.map(run => {
    if (!completed(run)) return [run.day, run.excluded];
    const { stars, moons } = pool([run.counts], "whole");
    return [run.day, stars, moons];
  })).toEqual([
    ["2026-09-01", 13, 2], ["2026-09-04", 15, 3], ["2026-09-07", 14, 1], ["2026-09-14", 16, 3],
    ["2026-09-21", 14, 2], ["2026-09-28", "interrupted"], ["2026-10-05", 16, 2],
    ["2026-10-12", 17, 2], ["2026-10-19", 16, 1], ["2026-10-26", 18, 3],
  ]);
  expect(summary("Sam", single!, "whole")).toBe("Sam caught more stars and also tapped more moons.");
  expect(compare(grouped!, "whole")).toEqual({
    start: { stars: 42, moons: 6, outOf: 60 }, end: { stars: 51, moons: 6, outOf: 60 }, checkInput: false,
  });
  expect(compare(grouped!, "first")).toMatchObject({
    start: { stars: 24, moons: 2, outOf: 30 }, end: { stars: 26, moons: 3, outOf: 30 },
  });
  expect(compare(grouped!, "last")).toMatchObject({
    start: { stars: 18, moons: 4, outOf: 30 }, end: { stars: 25, moons: 3, outOf: 30 },
  });
  expect(summary("Sam", grouped!, "whole")).toContain("7 of the extra catches");
});

test("the local catalog points to existing game pages and matches real level-one titles", () => {
  for (const game of games) {
    expect(existsSync("src/app" + game.href + "/page.tsx")).toBe(true);
    if (game.href.startsWith("/play/")) {
      for (const band of ["sprout", "scout"]) {
        const file = "../api/src/PipQuiz.Api/Content/" + game.id + "/" + band + "-level-1.json";
        const level = JSON.parse(readFileSync(file, "utf8"));
        expect(level).toMatchObject({ activityId: game.id, title: game.title, ageBand: band, level: 1 });
      }
    }
  }
});

test("practice must pass before a start and only a fresh completed run can set a baseline", () => {
  const practice = apply(parent, { type: "start", id: sam }, { type: "handoff", id: sam },
    { type: "ready", id: sam }, { type: "practice", id: sam });
  expect(family(practice, { type: "begin", id: sam })).toBe(practice);
  const failed = family(practice, { ...finish, outcome: { reason: "break" } });
  expect(failed.runs).toHaveLength(0);
  const interrupted = family(active, { ...finish, outcome: { reason: "help" } });
  const free = apply(interrupted, { type: "freePractice", id: sam },
    { ...finish, outcome: practiceOutcome }, { type: "begin", id: sam }, finish);
  expect(free.screen).toMatchObject({ step: "rest" });
  expect(free.runs).toEqual(interrupted.runs);
  expect(status(free, sam).baseline).toBeUndefined();
});

test("rounds use real presses, alternate forms, and store only counts and metadata", () => {
  const all = { ...finish, outcome: { ...finish.outcome, presses: Array(40).fill(true) } };
  const state = back(family(active, all));
  expect(state.runs[0]).toMatchObject({ form: "A", counts: { first: { stars: 10, moons: 10 } } });
  const next = begin(family(state, { type: "advance", id: sam }));
  expect(next.screen).toMatchObject({ step: "round", form: "B" });
  const done = family(next, finish);
  expect(status(done, sam).baseline).toBe(state.runs[0]);
  expect(JSON.stringify(done)).not.toContain("presses");
});
