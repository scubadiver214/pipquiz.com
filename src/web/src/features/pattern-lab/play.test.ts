import { expect, it } from "vitest";
import { example, generate } from "./engine";
import { apply, setup, start } from "./play";

it("restores every pose after a swap, reset, and undo", () => {
  let play = setup(start(example));
  play = apply(play, { type: "drop", tile: 0, slot: 0 });
  play = apply(play, { type: "drop", tile: 1, slot: 1 });
  play = apply(play, { type: "turn", direction: -1 });
  const before = play.run.board;
  play = apply(play, { type: "drop", tile: 0, slot: 1 });
  const swap = play.run.board;
  play = apply(play, { type: "reset" });
  play = apply(play, { type: "undo" });
  expect(play.run.board).toEqual(swap);
  expect(apply(play, { type: "undo" }).run.board).toEqual(before);
});

it("demonstrates only every third hint and locks a completed board", () => {
  let play = setup(start(generate(3, 17)));
  for (let i = 0; i < 8; i++) {
    const board = play.run.board;
    play = apply(play, { type: "hint" });
    play = apply(play, { type: "hint" });
    expect(play.run.board).toBe(board);
    expect(play.selected).toBeGreaterThanOrEqual(0);
    play = apply(play, { type: "hint" });
    expect(play.run.board).not.toBe(board);
  }
  expect(play.complete).toBe(true);
  expect(play.run.hints).toBe(24);
  expect(apply(play, { type: "reset" })).toBe(play);
});
