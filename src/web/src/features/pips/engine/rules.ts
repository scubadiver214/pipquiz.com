export type Operation = "add" | "multiply";
export type Tier = "tiny" | "little" | "brainy" | "master";
export type DifficultyConfig = {
  tier: Tier;
  operation: Operation;
  groups: number;
  cells: number;
  min: number;
  max: number;
};

const presets: readonly DifficultyConfig[] = [
  { tier: "tiny", operation: "add", groups: 3, cells: 4, min: 1, max: 10 },
  { tier: "little", operation: "add", groups: 4, cells: 4, min: 1, max: 20 },
  { tier: "brainy", operation: "add", groups: 5, cells: 6, min: 1, max: 50 },
  { tier: "master", operation: "add", groups: 6, cells: 8, min: 1, max: 100 },
  { tier: "brainy", operation: "multiply", groups: 5, cells: 6, min: 2, max: 100 },
  { tier: "master", operation: "multiply", groups: 6, cells: 8, min: 2, max: 144 },
];

export function difficulty(tier: Tier, operation: Operation): DifficultyConfig {
  const preset = presets.find((p) => p.tier === tier && p.operation === operation);
  if (!preset) throw new RangeError("Unsupported Pips level or operation");
  return { ...preset };
}

export function validConfig(config: DifficultyConfig): boolean {
  return presets.some(
    (p) =>
      config?.tier === p.tier &&
      config.operation === p.operation &&
      config.min === p.min &&
      config.max === p.max &&
      config.cells === p.cells &&
      config.groups === p.groups,
  );
}

export function validSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
}

export type NumberCell = { id: string; value: number };
export type NumberGroup = readonly NumberCell[];
export type MetaPuzzle = { config: DifficultyConfig; finale: NumberGroup };
export type PuzzleDefinition = MetaPuzzle & {
  version: 1;
  seed: number;
  groups: readonly NumberGroup[];
};

type Pair = readonly [NumberCell, NumberCell];
export type SolutionCandidate = { answer: NumberCell; pairs: readonly Pair[] };
export type PuzzleSolution = { groups: SolutionCandidate[]; finale: SolutionCandidate };
export type ValidationResult<T = SolutionCandidate> =
  { valid: true; solution: T } | { valid: false; error: string };

export function calculate(a: number, b: number, operation: Operation): number {
  return operation === "add" ? a + b : a * b;
}

// At most eight cells. Compare every unordered pair with every distinct result
// (O(n³)), grouping by answer cell rather than by numeric value.
export function findValidAnswers(group: NumberGroup, operation: Operation): SolutionCandidate[] {
  if (operation !== "add" && operation !== "multiply") return [];
  if (group.some((cell) => !Number.isSafeInteger(cell.value))) return [];
  const answers: SolutionCandidate[] = [];
  for (const answer of group) {
    const pairs: Pair[] = [];
    for (let i = 0; i < group.length; i++) {
      const a = group[i];
      if (a.id === answer.id) continue;
      for (let j = i + 1; j < group.length; j++) {
        const b = group[j];
        if (b.id === answer.id || b.id === a.id) continue;
        if (calculate(a.value, b.value, operation) === answer.value) pairs.push([a, b]);
      }
    }
    if (pairs.length) answers.push({ answer, pairs });
  }
  return answers;
}

type GroupPolicy = { cells?: number; min?: number; max?: number; allowRepeats?: boolean };

export function validateGroup(
  group: NumberGroup,
  operation: Operation,
  policy: GroupPolicy = {},
): ValidationResult {
  if (
    !Array.isArray(group) ||
    group.length < 3 ||
    (policy.cells !== undefined && group.length !== policy.cells)
  ) {
    return { valid: false, error: "Invalid cell count" };
  }
  const min = policy.min ?? (operation === "add" ? 1 : 2);
  const max = policy.max ?? Number.MAX_SAFE_INTEGER;
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    return { valid: false, error: "Invalid numeric bounds" };
  }
  const ids = new Set<string>();
  const values = new Set<number>();
  for (const cell of group) {
    if (!cell || typeof cell.id !== "string" || !cell.id || ids.has(cell.id)) {
      return { valid: false, error: "Missing or repeated cell ID" };
    }
    if (
      !Number.isSafeInteger(cell.value) ||
      cell.value < min ||
      cell.value > max ||
      (!policy.allowRepeats && values.has(cell.value))
    ) {
      return { valid: false, error: "Invalid or repeated cell value" };
    }
    ids.add(cell.id);
    values.add(cell.value);
  }
  const solutions = findValidAnswers(group, operation);
  if (solutions.length !== 1) return { valid: false, error: "Expected one answer cell" };
  return { valid: true, solution: solutions[0] };
}

export function solveMetaPuzzle(puzzle: MetaPuzzle): SolutionCandidate[] {
  return findValidAnswers(puzzle.finale, puzzle.config.operation);
}

export function validatePuzzle(puzzle: PuzzleDefinition): ValidationResult<PuzzleSolution> {
  if (puzzle?.version !== 1 || !validSeed(puzzle.seed) || !validConfig(puzzle.config)) {
    return { valid: false, error: "Invalid version, seed or difficulty" };
  }
  const { config, groups, finale } = puzzle;
  if (!Array.isArray(groups) || groups.length !== config.groups) {
    return { valid: false, error: "Incorrect group count" };
  }
  const { min, max, cells, operation } = config;
  const last = validateGroup(finale, operation, { min, max, cells: config.groups });
  if (!last.valid) return last;
  const proofs: SolutionCandidate[] = [];
  for (let i = 0; i < groups.length; i++) {
    const result = validateGroup(groups[i], operation, { min, max, cells });
    if (!result.valid) return result;
    if (result.solution.answer.value !== finale[i].value) {
      return { valid: false, error: "Answer does not match its finale position" };
    }
    proofs.push(result.solution);
  }
  return { valid: true, solution: { groups: proofs, finale: last.solution } };
}
