import { describe, expect, it } from "vitest";
import { difficulty, findValidAnswers, generatePuzzle } from "./engine";
import { applyMove, currentGroup, elapsed, scoreRound, startRound, type RoundState } from "./round";
import { deserialize, newGame, serialize, suggestion, updateRound, type Result } from "./progress";
import { groupQuestion } from "./coaching";
import { createGameEvents } from "../pip/gameEvents";
import { practiceAnswer } from "../pip/lessons/practice";

function initial(timed = false) {
  return startRound(generatePuzzle(difficulty("tiny", "add"), 57), timed, 100);
}

function pick(round: RoundState, correct: boolean, now = 200) {
  const group = currentGroup(round);
  const [solution] = findValidAnswers(group, round.puzzle.config.operation);
  const cell = group.find((c) => (c.id === solution.answer.id) === correct)!;
  return applyMove(round, { type: "choose", index: round.index, id: cell.id }, now);
}

describe("Pips round", () => {
  it("offers a separate valid example for each operation and finale without copying the board", () => {
    for (const operation of ["add", "multiply"] as const) {
      const round = startRound(generatePuzzle(difficulty("master", operation), 57), false, 0);
      const game = createGameEvents("pips");
      for (let index = 0; index <= round.puzzle.groups.length; index++) {
        const current = { ...round, index };
        game.start(groupQuestion(current));
        const question = game.snapshot().question!;
        expect(question.config).toBeUndefined();
        expect(question.example?.type).toBe(operation === "add" ? "addition" : "multiplication");
        expect(new Set(question.example!.operands).size).toBe(2);
        const values = currentGroup(current).map((tile) => tile.value);
        expect(values).not.toContain(Number(practiceAnswer(question.example!)));
      }
    }
  });
  it("counts real retries, caps hints and rejects duplicate, invalid and stale moves", () => {
    let state = initial();
    expect(applyMove(state, { type: "choose", index: 0, id: "unknown" }, 100)).toBe(state);
    expect(applyMove(state, { type: "next", index: 0 }, 100)).toBe(state);
    state = pick(state, false);
    expect(state.wrong).toBeTruthy();
    for (let i = 0; i < 4; i++) state = applyMove(state, { type: "hint", index: 0 }, 200);
    expect(state).toMatchObject({ attempts: 1, hints: 3, hintLevel: 3, index: 0 });
    state = pick(state, true);
    expect(pick(state, true)).toBe(state);
    const next = applyMove(state, { type: "next", index: 0 }, 300);
    expect(next).toMatchObject({ attempts: 2, index: 1, hints: 3, hintLevel: 0, wrong: null });
    expect(applyMove(next, { type: "next", index: 0 }, 400)).toBe(next);
    expect(applyMove(next, { type: "choose", index: 0, id: currentGroup(next)[0].id }, 400)).toBe(next);
  });

  it("pauses challenge time on breaks and feedback, with no clock in practice", () => {
    expect(elapsed(initial(), 400)).toBeNull();
    const paused = applyMove(initial(true), { type: "pause" }, 120);
    expect(pick(paused, true)).toBe(paused);
    expect(applyMove(paused, { type: "hint", index: 0 }, 130)).toBe(paused);
    expect(elapsed(paused, 2000)).toBe(20);
    const resumed = applyMove(paused, { type: "resume" }, 2500);
    const solved = pick(resumed, true, 2525);
    expect(elapsed(solved, 3000)).toBe(45);
    const next = applyMove(solved, { type: "next", index: 0 }, 4000);
    expect(elapsed(next, 4100)).toBe(145);
    expect(solved.puzzle).toEqual(initial().puzzle);
  });

  it.each([
    [0, 3],
    [1, 3],
    [2, 2],
    [3, 1],
  ])("scores one finish with %i retries", (misses, stars) => {
    let state = initial();
    for (let i = 0; i < misses; i++) state = pick(state, false);
    for (let index = 0; index < 3; index++) {
      state = pick(applyMove(state, { type: "hint", index }, 110), true);
      state = applyMove(state, { type: "next", index }, 220);
    }
    expect(currentGroup(state)).toBe(state.puzzle.finale);
    expect(scoreRound(state).stars).toBe(0);
    state = pick(state, true);
    expect(state.phase).toBe("completed");
    expect(pick(state, true)).toBe(state);
    expect(scoreRound(state)).toEqual({
      attempts: 4 + misses,
      correct: 4,
      accuracy: 4 / (4 + misses),
      hints: 3,
      stars,
    });
    const game = updateRound(newGame(), state);
    expect(updateRound(game, state).history).toHaveLength(1);
    const loaded = deserialize(serialize(game, 300));
    expect(loaded.history).toEqual(game.history);
    expect(loaded.round).toBeNull();
  });
});

describe("device saves", () => {
  it("regenerates a paused, solved board, preserving hints without serializing a puzzle", () => {
    const game = newGame();
    expect(game.preferences.sound).toBe(true);
    game.preferences.sound = false;
    game.options.timed = true;
    game.round = pick(applyMove(initial(true), { type: "hint", index: 0 }, 150), true);
    const raw = serialize(game, 400);
    expect(raw).not.toContain("finale");
    expect(deserialize(raw).round).toEqual({ ...game.round, paused: true });
    expect(deserialize(raw).preferences.sound).toBe(false);
  });

  it("rejects unsupported versions, options, fields and inconsistent round boundaries", () => {
    const game = updateRound(newGame(), initial());
    const data = JSON.parse(serialize(game, 200));
    for (const patch of [
      { seed: -1 },
      { index: 4 },
      { index: 2, attempts: 1 },
      { hints: 2 },
      { hintLevel: 4 },
      { elapsedMs: 0 },
      { phase: "completed" },
      { index: 3, phase: "solved", attempts: 5 },
    ]) {
      expect(() => deserialize(JSON.stringify({ ...data, active: { ...data.active, ...patch } }))).toThrow();
    }
    for (const patch of [
      { version: 2 },
      { history: [null] },
      { preferences: {} },
      { options: { tier: "tiny", operation: "multiply", timed: false } },
    ]) {
      expect(() => deserialize(JSON.stringify({ ...data, ...patch }))).toThrow();
    }
    expect(() => deserialize("{")).toThrow();
  });

  it("retains only twelve results and resumes an unfinished finale exactly once", () => {
    let game = newGame();
    for (let attempt = 0; attempt < 14; attempt++) {
      let round = initial();
      for (let index = 0; index < 3; index++) {
        round = applyMove(pick(round, true), { type: "next", index }, 220);
      }
      game = deserialize(serialize(updateRound(game, round), 300));
      expect(game.round?.index).toBe(3);
      expect(currentGroup(game.round!)).toEqual(round.puzzle.finale);
      const resumed = applyMove(game.round!, { type: "resume" }, 320);
      const done = pick(resumed, true, 330);
      game = updateRound(updateRound(game, done), done);
      expect(game.history).toHaveLength(Math.min(attempt + 1, 12));
    }
  });

  it("suggests only one step after three comparable rounds", () => {
    const r: Result = { tier: "little", operation: "add", attempts: 5, hints: 0, elapsedMs: null };
    expect(suggestion([r, r])).toBeUndefined();
    expect(suggestion([r, r, r])).toBe("brainy");
    expect(suggestion([r, r, { ...r, hints: 1 }])).toBeUndefined();
    expect(suggestion([r, r, r].map((a) => ({ ...a, hints: 4 })))).toBe("tiny");
  });
});
