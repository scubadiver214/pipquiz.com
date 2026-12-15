import { describe, expect, it } from "vitest";
import {
  demonstrate,
  emptyBoard,
  example,
  freshPuzzle,
  generate,
  helpfulMove,
  matches,
  place,
  rotate,
  signature,
  solved,
  turn,
  validBoard,
  validPuzzle,
  type Puzzle,
} from "./engine";

describe("Pattern Lab", () => {
  it("selects bigger starters and more rotations without changing saved puzzles", () => {
    for (const band of ["sprout", "scout"] as const) {
      const starter = freshPuzzle(0, 1, [], band);
      expect(starter.tiles).toHaveLength(3);
      expect(generate(0, starter.seed)).toEqual(starter);
    }
    const older = freshPuzzle(2, 1, [], "scout");
    expect(older.target.filter(tile => !older.tiles.includes(tile)).length).toBeGreaterThanOrEqual(3);
    expect(generate(2, older.seed)).toEqual(older);
    expect(freshPuzzle(0, 1, [])).toEqual(generate(0, 1));
  });

  it("rotates the four positions and directional symbols together", () => {
    expect(rotate("0osd", 1)).toBe("s1do");
    expect(rotate("0osd", -1)).toBe("od3s");
    for (const pattern of ["0123", "opds", "s0d2"]) {
      let p = pattern;
      for (let i = 0; i < 4; i++) p = rotate(p, 1);
      expect(p).toBe(pattern);
    }
    const board = place(place(emptyBoard(example), 0, 0), 1, 1);
    expect(solved(example, board)).toBe(false);
    expect(solved(example, turn(board, 1, 1))).toBe(true);
  });

  it("swaps on occupied slots and always leaves exactly one copy of each tile", () => {
    const first = place(turn(emptyBoard(example), 0, -1), 0, 1);
    expect(place(first, 1, 1)).toEqual([
      { slot: -1, turns: 3 },
      { slot: 1, turns: 0 },
    ]);
    const both = place(first, 1, 0);
    expect(place(both, 1, 1)).toEqual([
      { slot: 0, turns: 3 },
      { slot: 1, turns: 0 },
    ]);
    expect(place(both, 0, -1)[0]).toEqual({ slot: -1, turns: 3 });
    for (const slot of [-2, 0.1, 2, NaN]) expect(place(first, 0, slot)).toBe(first);
    expect(place(first, 7, 1)).toBe(first);
    expect(validBoard(example, [first[0], first[0]])).toBe(false);
    expect(validBoard(example, [{ slot: 5, turns: 2 }, first[1]])).toBe(false);
  });

  it("accepts visually equivalent tiles and rejects malformed targets", () => {
    const p: Puzzle = { ...example, tiles: ["ooss", "soso"], target: ["ooss", "soso"] };
    expect(validPuzzle(p)).toBe(true);
    expect(
      solved(p, [
        { slot: 1, turns: 1 },
        { slot: 0, turns: 3 },
      ]),
    ).toBe(true);
    for (const patch of [
      { slots: [1, 1] },
      { slots: [0, 20] },
      { tiles: ["oooo"] },
      { target: ["oooo", "oooo"] },
      { columns: 0 },
      { tiles: ["oops", "ab12"] },
    ])
      expect(validPuzzle({ ...example, ...patch })).toBe(false);
    expect(() => generate(4, 2)).toThrow();
    expect(() => generate(1, -1)).toThrow();
  });

  it.each([0, 1, 2, 3])(
    "generates repeatable tier %i targets and hints preserve already-matched regions",
    (tier) => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 500; seed++) {
        const p = generate(tier, seed);
        expect(generate(tier, seed)).toEqual(p);
        expect(validPuzzle(p)).toBe(true);
        seen.add(signature(p));
        let board = emptyBoard(p);
        expect(solved(p, board)).toBe(false);
        for (let i = 0; i < board.length; i++) board = place(turn(board, i, -1), i, (i + 1) % board.length);
        for (let step = 0; step < p.slots.length; step++) {
          const move = helpfulMove(p, board);
          if (!move) break;
          const next = demonstrate(board, move);
          for (let slot = 0; slot < p.slots.length; slot++)
            if (matches(p, board, slot) && !matches(p, next, slot)) throw Error("Hint broke a match");
          board = next;
        }
        expect(solved(p, board)).toBe(true);
      }
      expect(seen.size).toBeGreaterThan(100);
      expect(seen.has(signature(freshPuzzle(tier, 1, [signature(generate(tier, 1))])))).toBe(true);
      expect(signature(freshPuzzle(tier, 1, [signature(generate(tier, 1))]))).not.toBe(
        signature(generate(tier, 1)),
      );
    },
  );
});
