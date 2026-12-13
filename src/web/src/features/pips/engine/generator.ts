import { fallback } from "./fallback";
import {
  calculate,
  findValidAnswers,
  validConfig,
  validSeed,
  validatePuzzle,
  type DifficultyConfig,
  type NumberGroup,
  type Operation,
  type PuzzleDefinition,
} from "./rules";

type Rng = () => number;
export type GeneratorDiagnostics = { attempts: number; rejected: number; fallback: boolean };

// Mulberry32. Keep this sequence and the order of draws stable within schema v1.
export function seededRng(seed: number): Rng {
  if (!validSeed(seed)) throw new RangeError("Expected an unsigned 32-bit seed");
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function choose<T>(items: T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffle(values: number[], rng: Rng) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function cells(numbers: number[], prefix: string): NumberGroup {
  return numbers.map((value, i) => ({ id: prefix + "-" + i, value }));
}

// Index possible operand pairs by their result. For multiplication, practice
// tables up to 10 (Brainy) or 12 (Master) in the feeder groups.
function equations(values: number[], operation: Operation, limit: number) {
  const targets = new Map<number, [number, number][]>();
  const available = new Set(values);
  const terms = values.filter((n) => n <= limit);
  for (let i = 0; i < terms.length; i++) {
    for (let j = i + 1; j < terms.length; j++) {
      const a = terms[i],
        b = terms[j];
      const result = calculate(a, b, operation);
      if (!available.has(result)) continue;
      const pairs = targets.get(result) ?? [];
      pairs.push([a, b]);
      targets.set(result, pairs);
    }
  }
  return targets;
}

function domain(config: DifficultyConfig) {
  if (!validConfig(config)) throw new RangeError("Invalid Pips difficulty configuration");
  const { min, max, operation } = config;
  const values = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const limit = operation === "add" ? max : Math.sqrt(max);
  return { values, targets: equations(values, operation, limit) };
}

// Start from a proven equation. Try each distractor at most once and discard
// any that introduce another answer cell. No unbounded retry loops.
function buildGroup(
  pool: ReturnType<typeof domain>,
  target: number,
  count: number,
  operation: Operation,
  rng: Rng,
  prefix: string,
): NumberGroup | null {
  const pairs = pool.targets.get(target);
  if (!pairs) return null;
  const numbers = [...choose(pairs, rng), target];
  for (const value of shuffle(pool.values.slice(), rng)) {
    if (numbers.length === count) break;
    if (numbers.includes(value)) continue;
    numbers.push(value);
    if (findValidAnswers(cells(numbers, prefix), operation).length !== 1) numbers.pop();
  }
  return numbers.length === count ? cells(shuffle(numbers, rng), prefix) : null;
}

export function generateGroupForTarget(target: number, config: DifficultyConfig, rng: Rng): NumberGroup {
  const group = buildGroup(domain(config), target, config.cells, config.operation, rng, "g");
  if (!group) throw new RangeError("Unreachable group target");
  return group;
}

const maxAttempts = 12;

export function generateWithDiagnostics(config: DifficultyConfig, seed: number, budget = maxAttempts) {
  if (!Number.isInteger(budget) || budget < 0 || budget > maxAttempts) {
    throw new RangeError("Invalid generation budget");
  }
  const rng = seededRng(seed);
  const feeders = domain(config);
  const { operation } = config;
  const values = [...feeders.targets.keys()];
  const targets = equations(values, operation, config.max);
  const finishes = [...targets.keys()];
  const base = { version: 1 as const, config: { ...config }, seed };
  const diagnostics: GeneratorDiagnostics = { attempts: 0, rejected: 0, fallback: false };

  for (let attempt = 0; attempt < budget; attempt++) {
    diagnostics.attempts++;
    const finale = buildGroup({ values, targets }, choose(finishes, rng), config.groups, operation, rng, "f");
    if (finale) {
      const groups: NumberGroup[] = [];
      for (const cell of finale) {
        const group = buildGroup(feeders, cell.value, config.cells, operation, rng, "g" + groups.length);
        if (!group) break;
        groups.push(group);
      }
      const puzzle = { ...base, groups, finale };
      if (validatePuzzle(puzzle).valid) return { puzzle, diagnostics };
    }
    diagnostics.rejected++;
  }

  const [last, ...rows] = fallback(config);
  const puzzle = { ...base, finale: cells(last, "f"), groups: rows.map((row, i) => cells(row, "g" + i)) };
  if (!validatePuzzle(puzzle).valid) throw new Error("Invalid Pips fallback");
  diagnostics.fallback = true;
  return { puzzle, diagnostics };
}

export function generatePuzzle(config: DifficultyConfig, seed: number): PuzzleDefinition {
  return generateWithDiagnostics(config, seed).puzzle;
}
