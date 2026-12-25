// A pattern is four symbols in reading order. 0, 1, 2, 3 are arrows pointing up, right, down, left.
export type Puzzle = {
  seed: number;
  tier: number;
  columns: number;
  slots: number[];
  tiles: string[];
  target: string[];
};

// A tile's permanent identity is its tray index. Slot -1 means home in the tray.
export type Pose = { slot: number; turns: number };
export type Board = readonly Pose[];
export const example: Puzzle = {
  seed: 0,
  tier: 0,
  columns: 2,
  slots: [0, 1],
  tiles: ["ooss", "0dd0"],
  target: ["ooss", "d11d"],
};

export function rotate(pattern: string, turns: number): string {
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    pattern = [2, 0, 3, 1]
      .map((index) => {
        const glyph = pattern[index];
        return "0123".includes(glyph) ? String((Number(glyph) + 1) % 4) : glyph;
      })
      .join("");
  }
  return pattern;
}

export function emptyBoard(puzzle: Puzzle): Board {
  return puzzle.tiles.map(() => ({ slot: -1, turns: 0 }));
}

export function validBoard(puzzle: Puzzle, board: Board): boolean {
  if (!Array.isArray(board) || board.length !== puzzle.tiles.length) return false;
  const used = new Set<number>();
  for (const pose of board) {
    if (!pose || !Number.isInteger(pose.turns) || pose.turns < 0 || pose.turns > 3) return false;
    if (pose.slot === -1) continue;
    if (
      !Number.isInteger(pose.slot) ||
      pose.slot < 0 ||
      pose.slot >= puzzle.slots.length ||
      used.has(pose.slot)
    )
      return false;
    used.add(pose.slot);
  }
  return true;
}

export function matches(puzzle: Puzzle, board: Board, slot: number): boolean {
  const id = board.findIndex((pose) => pose.slot === slot);
  return id >= 0 && rotate(puzzle.tiles[id], board[id].turns) === puzzle.target[slot];
}

export function solved(puzzle: Puzzle, board: Board) {
  return (
    validPuzzle(puzzle) &&
    validBoard(puzzle, board) &&
    puzzle.target.every((_, i) => matches(puzzle, board, i))
  );
}

// Dropping on an occupied slot swaps positions. From the tray, the displaced tile returns home.
export function place(board: Board, id: number, slot: number): Board {
  if (
    !Number.isInteger(id) ||
    !board[id] ||
    !Number.isInteger(slot) ||
    slot < -1 ||
    slot >= board.length ||
    board[id].slot === slot
  )
    return board;
  return board.map((pose, i) => {
    if (i === id) return { ...pose, slot };
    if (slot !== -1 && pose.slot === slot) return { ...pose, slot: board[id].slot };
    return pose;
  });
}

export function turn(board: Board, id: number, direction: 1 | -1): Board {
  if (!board[id]) return board;
  return board.map((pose, i) => (i === id ? { ...pose, turns: (pose.turns + direction + 4) % 4 } : pose));
}

export const tiers = ["Starter", "Explorer", "Builder", "Master"] as const;

// Every layout's numbers are cell offsets in the rectangular grid, in reading order.
function layout(tier: number, seed: number): [number, number[]] {
  if (tier === 0) return seed % 2 ? [2, [0, 1]] : [3, [0, 1, 2]];
  if (tier === 1) return [2, [0, 1, 2, 3]];
  if (tier === 2)
    return [
      3,
      [
        [0, 1, 2, 3, 5],
        [1, 3, 4, 5, 7],
        [0, 1, 2, 4, 7],
        [0, 1, 3, 4, 5],
      ][seed % 4],
    ];
  return [
    3,
    [
      [0, 1, 2, 3, 4, 5],
      [0, 1, 2, 4, 6, 7, 8],
      [0, 1, 2, 3, 5, 6, 7, 8],
    ][seed % 3],
  ];
}

// Frozen v1 decks and draw order also used by the API's independent finish check.
const decks = [
  "ooss ddop ppso 0dd0 xxxs sppp dooo xoxs",
  "0sod pxxd 3d1p ooss 0psd x2do 10sp ppso sx0o d0pd",
  "0sod 1sod 3d1p 3ddp 0psd x2do 10sp p1so sx0o d0pd s1xd 0p3o",
  "0sod 1sod 2sod 3sod 0sdo 1sdo 2sdo 3sdo 0osd 1osd 2osd 3osd",
];

export function generate(tier: number, seed: number): Puzzle {
  if (!Number.isInteger(tier) || !decks[tier] || !Number.isInteger(seed) || seed < 1 || seed > 0x7fffffff)
    throw new RangeError("Invalid Pattern Lab tier or seed");
  const [columns, slots] = layout(tier, seed);
  let state = seed;
  function draw(limit: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * limit);
  }
  function shuffle(values: string[]) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = draw(i + 1);
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }
  const tiles = shuffle(decks[tier].split(" ")).slice(0, slots.length);
  const target = shuffle(tiles.slice()).map((pattern, i) =>
    rotate(pattern, i === 0 ? 1 + draw(3) : tier === 0 ? 0 : draw(4)),
  );
  const puzzle = { tier, seed, columns, slots, tiles, target };
  if (!validPuzzle(puzzle)) throw Error("Invalid Pattern Lab puzzle");
  return puzzle;
}

function canonical(pattern: string) {
  return [0, 1, 2, 3].map((n) => rotate(pattern, n)).sort()[0];
}

export function validPuzzle(puzzle: Puzzle): boolean {
  const { tier, seed, columns, slots, tiles, target } = puzzle;
  if (
    !Number.isInteger(tier) ||
    !decks[tier] ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0x7fffffff ||
    !Number.isInteger(columns) ||
    columns < 2 ||
    columns > 3 ||
    !Array.isArray(slots) ||
    !Array.isArray(tiles) ||
    !Array.isArray(target) ||
    slots.length < [2, 4, 5, 6][tier] ||
    slots.length > [3, 4, 5, 8][tier] ||
    slots.length !== tiles.length ||
    tiles.length !== target.length ||
    new Set(slots).size !== slots.length ||
    !slots.every((i) => Number.isInteger(i) && i >= 0 && i < columns * 3) ||
    ![...tiles, ...target].every((p) => typeof p === "string" && /^[osdpx0123]{4}$/.test(p))
  )
    return false;
  // Equal multisets of rotation classes prove a one-to-one matching exists, even with identical pieces.
  return tiles.map(canonical).sort().join() === target.map(canonical).sort().join();
}

export function signature(puzzle: Puzzle) {
  return [puzzle.columns, puzzle.slots.join(""), ...puzzle.target].join("/");
}

// Pick harder boards without changing the layout of any saved seed.
export function freshPuzzle(tier: number, seed: number, recent: readonly string[], band?: import("../children/validation").AgeBand) {
  let fallback: Puzzle | undefined;
  for (let i = 0; i < 24; i++) {
    const candidate = generate(tier, seed);
    if (!recent.includes(signature(candidate))) {
      if (!band) return candidate;
      fallback ??= candidate;
      const rotations = candidate.target.filter(pattern => !candidate.tiles.includes(pattern)).length;
      const minimum = band === "scout" && tier > 0 ? tier + 1 : 1;
      if (candidate.tiles.length >= 3 && rotations >= minimum) return candidate;
    }
    seed = (seed % 0x7fffffff) + 1;
  }
  if (fallback) return fallback;
  throw Error("No fresh target");
}

export type Match = { tile: number; slot: number; turns: number };

export function helpfulMove(puzzle: Puzzle, board: Board): Match | null {
  const slot = puzzle.target.findIndex((_, i) => !matches(puzzle, board, i));
  if (slot === -1) return null;
  for (let tile = 0; tile < board.length; tile++) {
    const pose = board[tile];
    if (pose.slot !== -1 && matches(puzzle, board, pose.slot)) continue;
    for (let turns = 0; turns < 4; turns++) {
      if (rotate(puzzle.tiles[tile], turns) === puzzle.target[slot]) return { tile, slot, turns };
    }
  }
  return null;
}

export function demonstrate(board: Board, hint: Match): Board {
  return place(board, hint.tile, hint.slot).map((pose, i) =>
    i === hint.tile ? { ...pose, turns: hint.turns } : pose,
  );
}
