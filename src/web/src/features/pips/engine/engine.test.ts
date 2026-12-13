import { describe, expect, it } from "vitest";
import {
  difficulty,
  findValidAnswers,
  generateGroupForTarget,
  generatePuzzle,
  generateWithDiagnostics,
  seededRng,
  solveMetaPuzzle,
  validateGroup,
  validatePuzzle,
  type NumberCell,
  type NumberGroup,
  type Operation,
  type PuzzleDefinition,
} from "./index";

function cells(...numbers: number[]): NumberGroup {
  return numbers.map((value, i) => ({ id: String(i), value }));
}

// Independent oracle indexed by value, including multiple cells of equal value.
function oracle(group: NumberGroup, operation: Operation) {
  const byValue = new Map<number, NumberCell[]>();
  for (const cell of group) {
    byValue.set(cell.value, [...(byValue.get(cell.value) ?? []), cell]);
  }
  const ids = new Set<string>();
  for (const a of group) {
    for (const b of group) {
      if (a === b) continue;
      const result = operation === "add" ? a.value + b.value : a.value * b.value;
      for (const cell of byValue.get(result) ?? []) {
        if (cell !== a && cell !== b) ids.add(cell.id);
      }
    }
  }
  return group.filter((c) => ids.has(c.id));
}

describe("Arithmetic and cell identity", () => {
  it("proves the tutorial and checks both operations", () => {
    const example = cells(2, 3, 5, 9);
    expect(findValidAnswers(example, "add")).toEqual([
      { answer: example[2], pairs: [[example[0], example[1]]] },
    ]);
    expect(validateGroup(example, "multiply").valid).toBe(false);
    expect(validateGroup(cells(2, 3, 6, 8), "multiply").valid).toBe(true);
    expect(validateGroup(cells(2, 4, 9), "add").valid).toBe(false);
    expect(validateGroup(cells(2, 3, 5, 8), "add").valid).toBe(false);
    expect(validateGroup(cells(2, 3, 6, 12), "multiply").valid).toBe(false);
  });

  it("distinguishes equal operands, equal answers and duplicate IDs", () => {
    const doubled = cells(2, 2, 4);
    expect(validateGroup(doubled, "add").valid).toBe(false);
    expect(validateGroup(doubled, "add", { allowRepeats: true }).valid).toBe(true);
    expect(validateGroup(doubled, "multiply", { allowRepeats: true }).valid).toBe(true);
    expect(validateGroup([doubled[0], doubled[0], doubled[2]], "add", { allowRepeats: true }).valid).toBe(
      false,
    );
    expect(findValidAnswers(cells(2, 3, 5, 5), "add")).toHaveLength(2);
    expect(findValidAnswers(cells(2, 4, 8), "multiply")).toHaveLength(1);
    expect(findValidAnswers(cells(2, 4, 7), "multiply")).toHaveLength(0);
    const pairs = findValidAnswers(cells(3, 4, 5, 6, 9), "add");
    expect(pairs).toHaveLength(1);
    expect(pairs[0].pairs).toHaveLength(2);
  });

  it("enforces integer bounds and rejects self-use with zero and one", () => {
    expect(validateGroup(cells(1, 9, 10), "add", { max: 10 }).valid).toBe(true);
    expect(validateGroup(cells(1, 9, 10), "add", { max: 9 }).valid).toBe(false);
    expect(validateGroup(cells(1, 9, 10), "add", { max: NaN }).valid).toBe(false);
    expect(validateGroup(cells(1, 2, 3, 6), "multiply").valid).toBe(false);
    expect(validateGroup(cells(0, 3, 4, 7), "add").valid).toBe(false);
    expect(validateGroup(cells(-2, 3, 1), "add").valid).toBe(false);
    expect(validateGroup(cells(-2, 3, 1), "add", { min: -2 }).valid).toBe(true);
    expect(validateGroup(cells(1.5, 2, 3.5), "add").valid).toBe(false);
    expect(validateGroup(cells(2, 2 ** 52, 2 ** 53), "multiply").valid).toBe(false);
    expect(findValidAnswers(cells(2, 2 ** 52, 2 ** 53), "multiply")).toHaveLength(0);
    expect(validateGroup(cells(1, Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER), "add").valid).toBe(
      true,
    );
    expect(findValidAnswers(cells(0, 2, 3), "add")).toHaveLength(0);
    expect(findValidAnswers(cells(1, 2, 3), "multiply")).toHaveLength(0);
  });

  it("agrees with brute force on 1,000 reproducible groups with repeated values", () => {
    for (let seed = 0; seed < 1000; seed++) {
      const random = seededRng(seed);
      const board = cells(...Array.from({ length: 8 }, () => Math.floor(random() * 17)));
      const op = seed % 2 === 0 ? "add" : "multiply";
      expect(
        findValidAnswers(board, op).map((a) => a.answer),
        "seed " + seed,
      ).toEqual(oracle(board, op));
    }
  });
});

const tiny = difficulty("tiny", "add");
const levels = [
  tiny,
  difficulty("little", "add"),
  difficulty("brainy", "add"),
  difficulty("master", "add"),
  difficulty("brainy", "multiply"),
  difficulty("master", "multiply"),
];

describe("Finale-first construction", () => {
  it("pins the v1 board order used by device saves", () => {
    // A changed board requires migrating the saved seed or bumping the version.
    const boards = levels.map((level) => {
      const { groups, finale } = generatePuzzle(level, 42);
      return [...groups, finale].map((row) => row.map((cell) => cell.value).join(",")).join(" / ");
    });
    expect(boards).toMatchInlineSnapshot(`
      [
        "9,6,5,4 / 3,1,9,2 / 5,6,3,1 / 9,3,6",
        "16,11,15,5 / 5,3,2,17 / 8,7,15,17 / 16,10,7,3 / 16,5,15,10",
        "41,11,13,38,48,25 / 38,47,3,33,37,30 / 3,50,1,33,17,8 / 3,6,41,9,21,26 / 24,7,6,43,22,2 / 38,33,50,9,24",
        "17,33,30,100,7,9,47,81 / 41,17,65,53,39,27,56,96 / 69,10,12,70,96,78,26,71 / 7,16,5,11,65,86,10,63 / 11,3,16,10,25,34,7,46 / 29,98,88,54,78,57,63,9 / 47,56,96,16,10,63",
        "31,10,41,72,8,80 / 31,8,2,3,14,6 / 82,9,10,79,96,90 / 82,15,2,3,5,19 / 9,14,8,93,16,72 / 80,6,90,15,72",
        "84,88,83,6,15,5,48,3 / 11,77,113,68,7,80,97,70 / 12,130,116,48,84,113,7,123 / 90,4,82,73,2,136,8,18 / 120,31,79,10,12,19,98,40 / 65,30,5,7,139,6,85,15 / 15,77,84,8,120,30",
      ]
    `);
  });

  it("rejects unknown presets, impossible targets, invalid bounds and seeds", () => {
    expect(() => difficulty("tiny", "multiply")).toThrow(RangeError);
    expect(() => generatePuzzle({ ...tiny, groups: 2 }, 1)).toThrow(RangeError);
    expect(() => generatePuzzle({ ...tiny, cells: 11 }, 1)).toThrow(RangeError);
    expect(() => generatePuzzle({ ...tiny, max: Infinity }, 1)).toThrow(RangeError);
    expect(() => generateWithDiagnostics(tiny, 1, Infinity)).toThrow(RangeError);
    for (const bad of [-1, 1.3, 2 ** 32, NaN]) expect(() => generatePuzzle(tiny, bad)).toThrow(RangeError);
    expect(() => generateGroupForTarget(2, tiny, seededRng(0))).toThrow(RangeError);
    expect(() => generateGroupForTarget(7, difficulty("brainy", "multiply"), seededRng(0))).toThrow(
      RangeError,
    );
    const group = generateGroupForTarget(10, tiny, seededRng(0));
    expect(oracle(group, "add").map((c) => c.value)).toEqual([10]);
  });

  it("rejects length, ID, version, ambiguity and mapping failures", () => {
    const puzzle = generatePuzzle(tiny, 0);
    const [a, b, c] = puzzle.groups;
    const invalid: PuzzleDefinition[] = [
      { ...puzzle, groups: [a, b] },
      { ...puzzle, groups: [a, b, c, a] },
      { ...puzzle, groups: [b, a, c] },
      { ...puzzle, groups: [a.slice(1), b, c] },
      { ...puzzle, groups: [[a[0], a[0], ...a.slice(2)], b, c] },
      { ...puzzle, finale: cells(3, 4, 8) },
      { ...puzzle, finale: cells(3, 4, 7, 7) },
      { ...puzzle, seed: -1 },
      { ...puzzle, config: { ...tiny, groups: 2 } },
    ];
    for (const bad of invalid) expect(validatePuzzle(bad).valid).toBe(false);
    expect(validatePuzzle(JSON.parse(JSON.stringify({ ...puzzle, version: 2 }))).valid).toBe(false);
    const larger = generatePuzzle(difficulty("little", "add"), 42);
    expect(validatePuzzle({ ...larger, finale: cells(3, 4, 7, 11) }).valid).toBe(false);
  });

  it.each(levels)("replays v1 and validates a forced fallback for $tier $operation", (config) => {
    for (const seed of [0, 42, 0xffffffff]) {
      const json = JSON.stringify(generatePuzzle(config, seed));
      expect(JSON.stringify(generatePuzzle(difficulty(config.tier, config.operation), seed))).toBe(json);
      const restored = JSON.parse(json);
      expect(validatePuzzle(restored).valid).toBe(true);
      expect(solveMetaPuzzle(restored)).toHaveLength(1);
    }
    const { puzzle, diagnostics } = generateWithDiagnostics(config, 0, 0);
    expect(diagnostics).toEqual({ attempts: 0, rejected: 0, fallback: true });
    expect(validatePuzzle(puzzle).valid).toBe(true);
  });

  it.each(levels)(
    "proves 2,000 fresh puzzles for $tier $operation",
    (config) => {
      const seen = new Set<string>();
      for (let seed = 0; seed < 2000; seed++) {
        const { puzzle, diagnostics } = generateWithDiagnostics(config, seed);
        if (diagnostics.fallback || !validatePuzzle(puzzle).valid)
          throw new Error("Generation failed at seed " + seed);
        const { groups, finale } = puzzle;
        if (oracle(finale, config.operation).length !== 1) throw new Error("Bad finale at seed " + seed);
        groups.forEach((group, i) => {
          const results = oracle(group, config.operation);
          if (results.length !== 1 || results[0].value !== finale[i].value) {
            throw new Error("Bad mapping at seed " + seed + ", group " + i);
          }
        });
        seen.add(JSON.stringify(groups));
      }
      expect(seen.size).toBeGreaterThan(1800);
    },
    20_000,
  );
});
