// Use the game's own coaching rules when recording the possible clue steps.
import { registerHooks } from "node:module";
import { existsSync, readdirSync, readFileSync } from "node:fs";
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith(".ts") && specifier.startsWith(".") && !specifier.endsWith(".ts")) {
      const file = specifier + ".ts";
      return next(existsSync(new URL(file, context.parentURL)) ? file : specifier + "/index.ts", context);
    }
    return next(specifier, context);
  },
});
const { helpSteps, exampleClue } = await import("../src/web/src/features/pip/coaching.ts");
const { puzzleExamples, puzzleClues } = await import("../src/web/src/features/pips/coaching.ts");
const { patternCoachClue, patternClue } = await import("../src/web/src/features/pattern-lab/play.ts");
const content = new URL("../src/api/src/PipQuiz.Api/Content/", import.meta.url);
const lines = new Set();
function add(activity, level, question) {
  lines.add(question.hint);
  for (const scout of [false, true])
    for (const visuals of [false, true])
      for (const line of helpSteps({ activity, level, question }, scout, visuals)) lines.add(line);
}
for (const dir of readdirSync(content, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  const folder = new URL(dir.name + "/", content);
  for (const file of readdirSync(folder).filter(name => name.endsWith(".json"))) {
    const level = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
    for (const item of level.items) add(level.activityId, level.level, item);
  }
}
add("pattern", 1, { hint: patternCoachClue });
for (const [operation, examples] of Object.entries(puzzleExamples)) {
  for (const operands of examples) {
    const example = { type: operation === "multiply" ? "multiplication" : "addition", operands };
    add("pips", 1, { hint: puzzleClues[operation], example });
    lines.add(exampleClue(example));
  }
}
for (let slot = 0; slot < 8; slot++)
  for (let tile = 0; tile < 8; tile++)
    for (let level = 0; level < 3; level++) lines.add(patternClue(level, slot, tile));
if (process.argv.includes("--feedback")) {
  const story = JSON.parse(readFileSync(new URL("../src/web/src/features/story/hints.json", import.meta.url), "utf8"));
  for (const steps of Object.values(story)) for (const clue of steps) lines.add(clue);
  for (const step of ["Narrow down the tiles", "Start with one tile", "Show the equation"]) lines.add(step);
}
console.log(JSON.stringify([...lines].filter(Boolean).sort(), null, 2));
