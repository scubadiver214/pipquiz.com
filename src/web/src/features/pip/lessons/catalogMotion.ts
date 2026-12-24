import cues from "../../play/speakClips.json";
import type { Question } from "../gameEvents";
import type { Clip, Lesson } from "./useLessonClock";
import mouthCues from "./catalogMouthCues.json";

const clips: Record<string, { file: string; start: number; duration: number }> = cues;
const recordedMouths = mouthCues as unknown as Record<string, Pick<Clip, "speech" | "mouths">>;
export type Demonstration =
  | { kind: "math"; expression: string; count?: number; change?: number }
  | { kind: "shapes"; shapes: string[]; rotation: number; mode: "rotate" | "sides" | "repeat" }
  | { kind: "sequence"; values: string[]; mode: "scan" | "reverse" | "swap" | "pair" | "pattern" | "steps" }
  | { kind: "trace"; points: number[][]; closed: boolean }
  | { kind: "maze" }
  | { kind: "focus"; compare: boolean }
  | { kind: "signal"; mode: "wait" | "word" | "shape" }
  | { kind: "conversation"; story: boolean }
  | { kind: "tiles"; operation: "add" | "multiply" | "rotate"; operands: readonly number[] };

function asStrings(value: unknown): string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string") ? value : [];
}

// Use only the public question configuration. Memory, attention and puzzle
// examples deliberately use separate objects so a demonstration cannot solve a turn.
export function demonstration(activity: string, question: Question): Demonstration | null {
  const config = (question.config ?? {}) as Record<string, unknown>;
  switch (activity) {
    case "math":
      return {
        kind: "math",
        expression: typeof config.expression === "string" ? config.expression : question.prompt.split(" =")[0],
        count: typeof config.count === "number" ? config.count : undefined,
        change: typeof config.change === "number" ? config.change : undefined,
      };
    case "sample":
      return { kind: "sequence", values: asStrings(config.pictures), mode: "scan" };
    case "shapes":
      return {
        kind: "shapes",
        shapes: asStrings(config.group),
        rotation: typeof config.rotation === "number" ? config.rotation : 0,
        mode: config.shadow ? "rotate" : question.prompt.includes("sides") ? "sides" : "repeat",
      };
    case "logic": {
      const values = question.prompt.split(",").map((s) => s.trim());
      return config.cols
        ? { kind: "maze" }
        : { kind: "sequence", values, mode: values.slice(0, -1).every((v) => /^\d+$/.test(v)) ? "steps" : "pattern" };
    }
    case "focus":
      return { kind: "focus", compare: Array.isArray(config.before) };
    case "memory":
      return { kind: "sequence", values: ["red", "blue", "green", "yellow"], mode: "pair" };
    case "hands":
      return {
        kind: "sequence", values: ["left", "left", "right"],
        mode: config.rule === "reverse" ? "reverse" : config.rule === "swap" ? "swap" : "scan",
      };
    case "pencil":
      return {
        kind: "trace",
        points: Array.isArray(config.points) ? config.points : [[10, 75], [50, 20], [90, 75]],
        closed: config.closed === true,
      };
    case "stopgo":
      return { kind: "signal", mode: question.prompt.startsWith("Wait") ? "wait" : question.prompt.includes("word") ? "word" : "shape" };
    case "story":
    case "kindness":
      return { kind: "conversation", story: activity === "story" };
    case "pattern":
      return { kind: "tiles", operation: "rotate", operands: [] };
    case "pips":
      return {
        kind: "tiles",
        operation: question.example?.type === "multiplication" ? "multiply" : "add",
        operands: question.example?.operands ?? [2, 3],
      };
    default:
      return null;
  }
}

export function recordedLine(text: string): Clip {
  const cue = clips[text];
  const duration = cue?.duration ?? Math.max(2.5, text.split(" ").length * 0.45);
  // Word boundaries are estimated from clip length for caption timing.
  // The mouth follows speech activity measured from the recorded waveform.
  // The reviewed lessons retain their manually aligned word cues.
  const words = text.split(/\s+/);
  const { speech = Math.max(0.1, duration - 0.12), mouths } = recordedMouths[text] ?? {};
  return {
    text,
    start: cue?.start ?? 0,
    audio: cue ? "/speak/" + cue.file : undefined,
    duration,
    speech,
    mouths,
    words: words.map((_, i) => [
      0.05 + (speech - 0.05) * i / words.length,
      0.05 + (speech - 0.05) * (i + 1) / words.length,
      i % 2 ? "wide" : "open",
    ]),
    markers: {},
  };
}

export function catalogLesson(hint: string): Lesson {
  return {
    track: { audio: "", clips: { look: recordedLine(hint) } },
    start: "rise",
    next: { rise: "look", look: "practice", practice: "fold" },
  };
}
