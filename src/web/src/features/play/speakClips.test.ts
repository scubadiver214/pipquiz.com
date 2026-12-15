import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { difficulty } from "../pips/engine";
import clips from "./speakClips.json";
import { speeds, voiceFile } from "./voiceSpeed";

test("every authored game prompt has a bundled Speak clip", () => {
  const content = "../api/src/PipQuiz.Api/Content";
  for (const dir of readdirSync(content, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const folder = join(content, dir.name);
    for (const file of readdirSync(folder).filter(name => name.endsWith(".json"))) {
      const level = JSON.parse(readFileSync(join(folder, file), "utf8"));
      for (const { prompt } of level.items) {
        expect(Object.hasOwn(clips, prompt), prompt).toBe(true);
      }
    }
  }
});

test("the puzzle can read every tile, group, operation and hint", () => {
  const phrases = ["Pip Finale", "Try", "or", "Start with", "plus", "times", "equals",
    "Look for a pair that makes one of them.", "What can you add to it?", "What can you multiply by it?",
    "Two plus three makes five. Tap 5.", "Two times three makes six. Tap 6.",
    "Add two tiles. Tap their sum.", "Multiply two tiles. Tap their product."];
  for (const tier of ["tiny", "little", "brainy", "master"] as const) {
    const { groups } = difficulty(tier, "add");
    for (let i = 1; i <= groups; i++) phrases.push(`Group ${i} of ${groups}`);
  }
  const { max } = difficulty("master", "multiply");
  for (let i = 1; i <= max; i++) phrases.push(String(i));
  for (const phrase of phrases) expect(Object.hasOwn(clips, phrase), phrase).toBe(true);
});

test("all voice cues reference a packaged MP3 and a playable range", () => {
  for (const { file, start, duration } of Object.values(clips)) {
    const files = speeds.map(speed => voiceFile(file, speed));
    expect(new Set(files).size).toBe(speeds.length);
    for (const variant of files) expect(existsSync(join("public/speak", variant)), variant).toBe(true);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(duration).toBeGreaterThan(0);
  }
});
