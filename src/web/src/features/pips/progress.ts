import { difficulty, generatePuzzle, type Operation, type Tier } from "./engine";
import { elapsed, scoreRound, type RoundState } from "./round";

export const tiers: readonly Tier[] = ["tiny", "little", "brainy", "master"];
export const tierNames: Record<Tier, string> = {
  tiny: "Tiny Pips",
  little: "Little Pips",
  brainy: "Brainy Pips",
  master: "Master Pips",
};

export type Options = { tier: Tier; operation: Operation; timed: boolean };
export type Preferences = { sound: boolean; calm: boolean; large: boolean };
export type Result = Pick<Options, "tier" | "operation"> & {
  attempts: number;
  hints: number;
  elapsedMs: number | null;
};
export type Game = {
  options: Options;
  preferences: Preferences;
  round: RoundState | null;
  history: Result[];
};

export function newGame(tier: Tier = "tiny"): Game {
  return {
    options: { tier, operation: "add", timed: false },
    preferences: { sound: false, calm: false, large: false },
    round: null,
    history: [],
  };
}

const historyLimit = 12;

export function updateRound(game: Game, round: RoundState): Game {
  if (game.round === round) return game;
  if (round.phase !== "completed") return { ...game, round };
  const { tier, operation } = round.puzzle.config;
  const { attempts, hints } = scoreRound(round);
  const result = { tier, operation, attempts, hints, elapsedMs: round.elapsedMs };
  return { ...game, round, history: [result, ...game.history].slice(0, historyLimit) };
}

export function suggestion(history: Result[]): Tier | undefined {
  const last = history.slice(0, 3);
  if (last.length !== 3) return;
  const { tier, operation } = last[0];
  if (!last.every((r) => r.tier === tier && r.operation === operation)) return;
  const count = difficulty(tier, operation).groups + 1;
  const level = tiers.indexOf(tier);
  if (last.every((r) => r.hints === 0 && count / r.attempts >= 0.8)) return tiers[level + 1];
  if (
    last.every((r) => count / r.attempts < 0.6 || r.hints >= 3) &&
    level > (operation === "multiply" ? 2 : 0)
  )
    return tiers[level - 1];
}

// Persist reproducible inputs and counters. Never accept a serialized board, proof or score.
export function serialize(game: Game, now: number) {
  const { round, preferences, options, history } = game;
  const active =
    round && round.phase !== "completed"
      ? {
          seed: round.puzzle.seed,
          index: round.index,
          phase: round.phase,
          attempts: round.attempts,
          hints: round.hints,
          hintLevel: round.hintLevel,
          elapsedMs: elapsed(round, now),
        }
      : null;
  return JSON.stringify({ version: 1, options, preferences, history, active });
}

function record(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("Expected a record");
}

function count(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max)
    throw Error("Invalid count");
  return value;
}

function flag(value: unknown): boolean {
  if (typeof value !== "boolean") throw Error("Invalid setting");
  return value;
}

function duration(value: unknown) {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER)
    throw Error("Invalid duration");
  return value;
}

function config(value: Record<string, unknown>) {
  const tier = tiers.find((t) => t === value.tier);
  const operation = value.operation;
  if (!tier || (operation !== "add" && operation !== "multiply")) throw Error("Unknown level");
  return difficulty(tier, operation);
}

function result(value: unknown): Result {
  record(value);
  const { tier, operation, groups } = config(value);
  return {
    tier,
    operation,
    attempts: count(value.attempts, groups + 1),
    hints: count(value.hints, 0, 3 * (groups + 1)),
    elapsedMs: duration(value.elapsedMs),
  };
}

export function deserialize(raw: string): Game {
  if (raw.length > 8192) throw Error("Oversized save");
  const data: unknown = JSON.parse(raw);
  record(data);
  const { options, preferences, active, history } = data;
  if (data.version !== 1 || !Array.isArray(history) || history.length > historyLimit)
    throw Error("Invalid save");
  record(preferences);
  record(options);
  const level = config(options);
  const timed = flag(options.timed);
  let round: RoundState | null = null;
  if (active !== null) {
    record(active);
    const index = count(active.index, 0, level.groups);
    const { phase } = active;
    if (phase !== "playing" && !(phase === "solved" && index < level.groups)) throw Error("Invalid phase");
    const elapsedMs = duration(active.elapsedMs);
    if ((elapsedMs !== null) !== timed) throw Error("Mismatched clock");
    const hintLevel = count(active.hintLevel, 0, 3);
    round = {
      puzzle: generatePuzzle(level, count(active.seed, 0, 0xffffffff)),
      paused: true,
      index,
      phase,
      elapsedMs,
      runningSince: null,
      wrong: null,
      attempts: count(active.attempts, index + Number(phase === "solved")),
      hints: count(active.hints, hintLevel, 3 * index + hintLevel),
      hintLevel,
    };
  }
  return {
    options: { tier: level.tier, operation: level.operation, timed },
    preferences: {
      calm: flag(preferences.calm),
      sound: flag(preferences.sound),
      large: flag(preferences.large),
    },
    round,
    history: history.map(result),
  };
}
