// Approved data only. A lesson cannot supply prose, a solution, markup or executable steps.
export const examples = {
  counting: { name: "Counting coins", operands: [5] },
  addition: { name: "Adding apples", operands: [4, 3] },
  subtraction: { name: "Taking balloons away", operands: [8, 3] },
  multiplication: { name: "Equal groups", operands: [3, 4] },
  division: { name: "Sharing equally", operands: [12, 3] },
  numberLine: { name: "Number line", operands: [3, 4] },
  blocks: { name: "Counting blocks", operands: [8] },
  tenFrame: { name: "Ten frame", operands: [7] },
  fraction: { name: "Pizza fractions", operands: [3, 8] },
  placeValue: { name: "Tens and ones", operands: [34] },
  array: { name: "Multiplication array", operands: [4, 3] },
  bond: { name: "Number bonds", operands: [3, 5] },
  missing: { name: "Missing number", operands: [5, 4] },
  pattern: { name: "Patterns", operands: [0, 2] },
  shape: { name: "Shapes", operands: [2] },
  clock: { name: "Telling time", operands: [3, 30] },
  money: { name: "Counting change", operands: [1, 2, 1, 3] },
  memory: { name: "Remember a row", operands: [1, 2, 0] },
  sequence: { name: "Number sequences", operands: [2, 2] },
  spelling: { name: "Spelling", operands: [0] },
  letter: { name: "Letter matching", operands: [3] },
} as const;

export type LessonType = keyof typeof examples;
export type Spec = { type: LessonType; operands: readonly number[] };
// Keep practice separate from the answer-bearing game catalog.
const smaller: Partial<Record<LessonType, readonly number[]>> = {
  multiplication: [2, 3],
  division: [8, 2],
  array: [3, 2],
  placeValue: [10],
  fraction: [2, 4],
  money: [0, 0, 1, 2],
  clock: [3, 0],
};

export function practiceSpec(type: LessonType, scout: boolean): Spec {
  const operands = (!scout && smaller[type]) || examples[type].operands;
  return { type, operands };
}

export const shapes = ["circle", "square", "triangle", "star"] as const;
export const words = ["cat", "sun", "dog", "hat", "bug", "pen"] as const;

function valid({ type, operands }: Spec) {
  if (operands.length !== examples[type].operands.length) return false;
  for (const n of operands) {
    if (!Number.isSafeInteger(n) || n < 0 || n > 99) return false;
  }
  const [a, b] = operands;
  switch (type) {
    case "counting":
    case "blocks":
      return a >= 1 && a <= 20;
    case "addition":
    case "bond":
    case "missing":
      return a >= 1 && b >= 1 && a + b <= 20;
    case "subtraction":
      return a <= 20 && b >= 1 && b <= a;
    case "multiplication":
    case "array":
      return a >= 1 && b >= 1 && a <= 6 && b <= 6 && a * b <= 30;
    case "division":
      return a >= 1 && a <= 30 && b >= 1 && b <= 6 && a % b === 0;
    case "numberLine":
      return a + b <= 10 && b > 0;
    case "tenFrame":
      return a <= 10;
    case "fraction":
      return b >= 2 && b <= 10 && a <= b;
    case "placeValue":
      return a >= 10;
    case "pattern":
      return a < shapes.length && b < shapes.length && a !== b;
    case "memory":
    case "shape":
      return operands.every((n) => n < shapes.length);
    case "clock":
      return a >= 1 && a <= 12 && b < 60 && b % 5 === 0;
    case "money":
      return operands.every((n) => n <= 5) && operands.some((n) => n > 0);
    case "sequence":
      return b >= 1 && a + b * 3 <= 99;
    case "spelling":
      return a < words.length;
    case "letter":
      return a < 26;
  }
}

export function parseLesson(value: unknown): Spec | null {
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== 2 ||
    !Object.hasOwn(value, "type") ||
    !Object.hasOwn(value, "operands")
  )
    return null;
  const { type, operands } = value as Partial<Spec>;
  if (typeof type !== "string" || !Object.hasOwn(examples, type) || !Array.isArray(operands)) return null;
  return valid({ type, operands }) ? { type, operands } : null;
}

export function lessonSteps({ type, operands: [a, b] }: Spec, practice: boolean): string[] {
  const objects = practice ? (type === "addition" ? "apples" : "balloons") : "coins";
  switch (type) {
    case "counting":
    case "blocks":
      return [
        "Look for the first one.",
        "Start there and count across each row.",
        "Tap each one as you count. How many are there?",
      ];
    case "addition":
      return [
        "Look at the first group of " + objects + ".",
        "Count the gold rings. Remember this group.",
        (b === 1 ? "Here comes one more." : "Here come " + b + " more.") + " Keep counting!",
        "Tap each one. How many altogether?",
      ];
    case "subtraction":
      return [
        "Look at all the " + objects + ".",
        "Find the ones with a ring.",
        "Watch " + b + " go away.",
        "Tap the ones left. How many are still here?",
      ];
    case "multiplication":
    case "array":
      return [
        "Look at one row. Count across.",
        "Each row has the same number.",
        "Count by " + b + " for each row. How many in all?",
      ];
    case "division":
      return [
        a === 1 ? "Here is one apple." : "Here are " + a + " apples.",
        b === 1 ? "Let’s fill one basket." : "Let’s share them equally among " + b + " baskets.",
        "Tap each basket in turn. How many apples in each?",
      ];
    case "numberLine":
      return ["Find " + a + " on the line.", "Move right " + b + " spaces.", "Tap the spot where you land."];
    case "tenFrame":
      return ["A full row has five.", "Look at both rows.", "How many spots are filled?"];
    case "fraction":
      return [
        "A pizza has " + b + " equal slices.",
        "Look at the slices with cheese.",
        "What fraction has cheese?",
      ];
    case "placeValue":
      return [
        "A long stack has ten blocks.",
        "Small blocks are ones.",
        "What number do the stacks and ones make?",
      ];
    case "bond":
      return ["One part is " + a + ".", "The other part is " + b + ".", "What is the whole?"];
    case "missing":
      return [
        "Find the empty space.",
        "Count up from " + a + " to " + (a + b) + ".",
        "How many steps did you take?",
      ];
    case "pattern":
      return ["Look at the first pair.", "Find the same pair again.", "What shape comes next?"];
    case "shape":
      return ["Look at the outline.", "Count the corners.", "What shape is this?"];
    case "clock":
      return [
        "Find the last hour the short hand reached.",
        "Count by fives from twelve for minutes.",
        "What time is it?",
      ];
    case "money":
      return [
        "Each coin shows its worth in cents.",
        "Start with the biggest value.",
        "How many cents altogether?",
      ];
    case "memory":
      return ["Look at the shapes in order.", "Remember the middle one.", "Which shape is missing?"];
    case "sequence":
      return ["Look at the first two numbers.", "How big is each jump?", "What number comes next?"];
    case "spelling":
      return [
        "Read the word " + words[a] + ".",
        "Remember the letters in order.",
        "Which spelling matches the word?",
      ];
    case "letter":
      return ["Look at this capital letter.", "Say its name.", "Find its lowercase partner."];
  }
}
