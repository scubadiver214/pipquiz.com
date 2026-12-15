import { expect, test, vi } from "vitest";
import { forms, score, type Form } from "./scoring";
import { createRunner, maxFrameGap, passed, warmup, type Mode } from "./runner";

const round: Mode = { kind: "round", form: "A", input: "Keyboard" };
function clock(mode: Mode = round) {
  const paint = vi.fn(), end = vi.fn();
  const origin = 321.125;
  const game = createRunner(mode, origin, paint, end);
  let time = 0;
  const advance = (until: number) => {
    while (time < until) {
      time = Math.min(time + 37, until);
      game.frame(origin + time);
    }
  };
  return { game, paint, end, advance, origin };
}

test.each(["A", "B"] as Form[])("form %s has 40 fixed active and blank intervals with no drift", form => {
  const { game, paint, end, advance, origin } = clock({ ...round, form });
  const order = forms[form];
  for (let i = 0; i < 40; i++) {
    const start = i * 2250;
    advance(start);
    expect(paint).toHaveBeenLastCalledWith(order[i]);
    advance(start + 1799);
    expect(paint).toHaveBeenLastCalledWith(order[i]);
    if (order[i] === "star") {
      game.press(origin + start + 1799, "Keyboard");
      game.press(origin + start + 1799, "Touch");
    }
    // The input deadline applies even before the first blank frame.
    game.press(origin + start + 1800, "Keyboard");
    advance(start + 1800);
    expect(paint).toHaveBeenLastCalledWith(null);
    advance(start + 2249);
    game.press(origin + start + 2249, "Keyboard");
    expect(end).not.toHaveBeenCalled();
  }
  advance(90000);
  game.stop("break");
  advance(90100);
  expect(end).toHaveBeenCalledTimes(1);
  const { presses } = end.mock.calls[0][0];
  expect(presses).toEqual(order.map(shape => shape === "star"));
  expect(score(presses, undefined, form)).toEqual({ counts: {
    first: { stars: 10, moons: 0 }, last: { stars: 10, moons: 0 },
  } });
  for (const half of [order.slice(0, 20), order.slice(20)])
    expect(half.filter(shape => shape === "moon")).toHaveLength(10);
});

test("practice uses six separate slots and requires both two catches and two skips", () => {
  const { advance, end, paint } = clock({ kind: "practice" });
  advance(13499);
  expect(end).not.toHaveBeenCalled();
  advance(13500);
  expect(paint.mock.calls.flat().filter(Boolean)).toEqual(warmup);
  expect(passed(end.mock.calls[0][0].presses)).toBe(false);
  expect(passed([true, false, false, true, false, true])).toBe(true);
  expect(passed([true, false, false, false, false, false])).toBe(false);
  expect(passed([true, true, true, true, true, false])).toBe(false);
  expect(passed([true, false, false, true])).toBe(false);
});

test("frame loss, clock rollback, stopping and switching controls never return a partial response", () => {
  for (const gap of [maxFrameGap + 1, -1, NaN, 90000]) {
    const { game, origin, end } = clock();
    game.frame(origin + gap);
    expect(end).toHaveBeenCalledWith({ reason: "timing" });
  }
  for (const reason of ["hidden", "interrupted", "help", "break", "stopped", "input"] as const) {
    const { game, origin, end, advance } = clock();
    if (reason === "input") game.press(origin, "Touch");
    else game.stop(reason);
    game.press(origin, "Keyboard");
    advance(90000);
    expect(end.mock.calls).toEqual([[{ reason }]]);
  }
});
