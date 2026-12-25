import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { difficulty } from "../pips/engine";
import instructions from "./instructions.json";
import clips from "./speakClips.json";
import { patternClue } from "../pattern-lab/play";
import { storyHints } from "../story/hints";
import { speeds, voiceFile } from "./voiceSpeed";

test("every authored game prompt has a bundled Speak clip", () => {
  for (const text of Object.values(instructions)) expect(Object.hasOwn(clips, text), text).toBe(true);
  const content = "../api/src/PipQuiz.Api/Content";
  for (const dir of readdirSync(content, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const folder = join(content, dir.name);
    for (const file of readdirSync(folder).filter(name => name.endsWith(".json"))) {
      const level = JSON.parse(readFileSync(join(folder, file), "utf8"));
      for (const { id, prompt, hint, config } of level.items) {
        expect(Object.hasOwn(clips, prompt), prompt).toBe(true);
        expect(Object.hasOwn(clips, hint), hint).toBe(true);
        if (dir.name === "story") {
          const steps = storyHints(id) ?? [];
          expect(new Set(steps).size, id).toBe(3);
          for (const text of steps) expect(Object.hasOwn(clips, text), text).toBe(true);
        }
        if (dir.name === "shapes") {
          const choices = config.choices.map((choice: { label: string }) => choice.label);
          const narration = "Your choices are " + choices.join(", ") + ".";
          expect(clips[narration as keyof typeof clips]?.file, narration).toBe(clips[prompt as keyof typeof clips].file);
        }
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

test("every Pattern Lab hint identifies the current spot and tile in Pip’s voice", () => {
  for (let slot = 0; slot < 8; slot++)
    for (let tile = 0; tile < 8; tile++)
      for (let level = 0; level < 3; level++) {
        const clue = patternClue(level, slot, tile);
        expect(Object.hasOwn(clips, clue), clue).toBe(true);
      }
});
