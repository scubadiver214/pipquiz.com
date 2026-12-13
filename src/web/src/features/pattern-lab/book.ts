import { generate, solved, validBoard } from "./engine";
import type { Run } from "./play";

export type Preferences = { calm: boolean; sound: boolean };
export type Save = Preferences & { version: 1; tutorial: boolean; active: Run | null };
export type Win = Omit<Run, "board">;
export type Book = { save: Save; wins: Win[] };
export function blank(): Book {
  return { save: { version: 1, calm: false, sound: false, tutorial: false, active: null }, wins: [] };
}

export function unlocked(wins: Win[]) {
  return wins.reduce((current, win) => Math.min(3, Math.max(current, win.tier + 1)), 0);
}

export function earned(wins: Win[]) {
  const badges = new Set<string>();
  for (const win of wins) {
    badges.add("lab-first");
    if (win.turned) badges.add("lab-turn");
    if (win.tier > 0) badges.add(["", "lab-explorer", "lab-builder", "lab-master"][win.tier]);
  }
  return badges;
}

export function recordRun(book: Book, run: Run, complete: boolean): Book {
  if (!run.seed) return complete ? { ...book, save: { ...book.save, tutorial: true } } : book;
  const { seed, tier, timed, elapsedMs, moves, hints, turned } = run;
  const add = complete && !book.wins.some((w) => w.seed === seed && w.tier === tier);
  return {
    save: { ...book.save, active: run },
    wins: add ? [...book.wins, { seed, tier, timed, elapsedMs, moves, hints, turned }] : book.wins,
  };
}

function validResult(win: Win) {
  return (
    win &&
    Number.isInteger(win.seed) &&
    win.seed > 0 &&
    win.seed <= 0x7fffffff &&
    Number.isInteger(win.tier) &&
    win.tier >= 0 &&
    win.tier < 4 &&
    typeof win.timed === "boolean" &&
    (win.timed || win.elapsedMs === 0) &&
    typeof win.turned === "boolean" &&
    [win.elapsedMs, win.moves, win.hints].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 2147483647)
  );
}

export function readBook(data: unknown): Book {
  if (!data || typeof data !== "object") throw Error("Missing save");
  const { save, wins } = data as Book;
  if (
    save?.version !== 1 ||
    [save.tutorial, save.sound, save.calm].some((v) => typeof v !== "boolean") ||
    !Array.isArray(wins) ||
    !wins.every(validResult) ||
    new Set(wins.map((w) => w.tier + "/" + w.seed)).size !== wins.length
  )
    throw Error("Invalid progress");
  const run = save.active;
  if (run !== null) {
    if (!validResult(run) || run.tier > unlocked(wins)) throw Error("Invalid level");
    const puzzle = generate(run.tier, run.seed);
    if (
      !validBoard(puzzle, run.board) ||
      solved(puzzle, run.board) !== wins.some((w) => w.tier === run.tier && w.seed === run.seed)
    )
      throw Error("Invalid board");
  }
  return { save, wins };
}
