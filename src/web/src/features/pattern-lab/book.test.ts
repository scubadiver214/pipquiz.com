import { expect, it } from "vitest";
import { blank, earned, readBook, recordRun, unlocked } from "./book";
import { demonstrate, example, generate, helpfulMove, place, turn } from "./engine";
import { start } from "./play";

it("keeps tutorial completion separate from progress and restores every tile orientation", () => {
  let book = recordRun(blank(), start(example), true);
  expect(book.save.sound).toBe(true);
  book.save.sound = false;
  expect(book.save.tutorial).toBe(true);
  expect(book.wins).toHaveLength(0);
  const run = start(generate(0, 42), true);
  run.board = turn(place(run.board, 0, 2), 0, -1);
  run.elapsedMs = 5200;
  run.moves = 2;
  book = recordRun(book, run, false);
  expect(readBook(JSON.parse(JSON.stringify(book)))).toEqual(book);
  expect(() => readBook({ ...book, save: { ...book.save, version: 2 } })).toThrow();
  expect(() => readBook({ ...book, save: { ...book.save, active: { ...run, tier: 1 } } })).toThrow();
  expect(() =>
    readBook({
      ...book,
      save: { ...book.save, active: { ...run, board: [{ slot: -1, turns: 4 }, ...run.board.slice(1)] } },
    }),
  ).toThrow();
  expect(() => readBook({ ...book, wins: [null] })).toThrow();
});

it("keeps the v1 browser and API fixtures aligned and awards each puzzle once", () => {
  const fixtures = ["201003", "13022230", "0110432333", "132350423301"];
  let book = blank();
  for (let tier = 0; tier < 4; tier++) {
    expect(unlocked(book.wins)).toBe(tier);
    const puzzle = generate(tier, 42);
    const run = start(puzzle);
    for (let i = 0; i < puzzle.tiles.length; i++) {
      run.board = demonstrate(run.board, helpfulMove(puzzle, run.board)!);
      run.moves++;
    }
    run.turned = true;
    expect(run.board.map((p) => String(p.slot) + String(p.turns)).join("")).toBe(fixtures[tier]);
    book = readBook(recordRun(recordRun(book, run, true), run, true));
    expect(book.wins).toHaveLength(tier + 1);
  }
  expect(earned(book.wins).size).toBe(5);
  expect(() => readBook({ ...book, wins: [...book.wins, ...book.wins] })).toThrow();
});
