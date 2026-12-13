import { shapes, words, type Spec } from "./lessonSpec";

export const coinValues = [25, 10, 5, 1];

export function clockTime(hour: number, minute: number) {
  return hour + ":" + String(minute).padStart(2, "0");
}

export function clockAngles(hour: number, minute: number) {
  return { hour: (hour % 12) * 30 + minute / 2, minute: minute * 6 };
}

export function equalShare(sizes: number[], index: number, total: number) {
  // One apple per basket on each pass. No apple can be created or lost.
  if (sizes[index] !== Math.min(...sizes) || sizes.reduce((n, size) => n + size, 0) >= total) return sizes;
  return sizes.map((size, i) => size + Number(i === index));
}

export function valueOfCoins(coins: readonly number[]) {
  return coins.reduce((sum, n, i) => sum + n * coinValues[i], 0);
}

// Practice is independent of a game and never posts attempts or awards stars.
export function practiceAnswer({ type, operands }: Spec): string {
  const [a, b] = operands;
  switch (type) {
    case "addition":
    case "bond":
    case "numberLine":
      return String(a + b);
    case "subtraction":
      return String(a - b);
    case "multiplication":
    case "array":
      return String(a * b);
    case "division":
      return String(a / b);
    case "missing":
      return String(b);
    case "sequence":
      return String(a + 3 * b);
    case "fraction":
      return a + "/" + b;
    case "clock":
      return clockTime(a, b);
    case "money":
      return String(valueOfCoins(operands));
    case "pattern":
    case "memory":
      return shapes[b];
    case "shape":
      return shapes[a];
    case "spelling":
      return words[a];
    case "letter":
      return String.fromCharCode(97 + a);
    case "placeValue":
    case "tenFrame":
    case "blocks":
    case "counting":
      return String(a);
  }
}

export function practiceChoices(spec: Spec): string[] {
  const answer = practiceAnswer(spec);
  const {
    type,
    operands: [a, b],
  } = spec;
  switch (type) {
    case "shape":
    case "pattern":
    case "memory": {
      const omit = ((type === "shape" ? a : b) + 1) % shapes.length;
      return shapes.filter((_, i) => i !== omit);
    }
    case "clock":
      return [clockTime(a, (b + 15) % 60), answer, clockTime((a % 12) + 1, b)].sort();
    case "spelling":
      return [answer, answer[1] + answer[0] + answer[2], answer[0] + answer[2] + answer[1]].sort();
    case "letter":
      return [0, 5, 9].map((n) => String.fromCharCode(97 + ((answer.charCodeAt(0) - 97 + n) % 26))).sort();
    case "fraction":
      return [0, 1, 2]
        .map((n) => (a + n) % (b + 1))
        .sort((x, y) => x - y)
        .map((n) => n + "/" + b);
    default: {
      // Vary the position of the answer without drawing a fresh set on every render.
      const offset = (a + (b ?? 0) + 1) % 3;
      const start = Math.min(type === "tenFrame" ? 8 : Infinity, Math.max(0, Number(answer) - offset));
      return [start, start + 1, start + 2].map(String);
    }
  }
}
