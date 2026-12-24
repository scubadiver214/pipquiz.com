import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { catalogLesson, demonstration } from "./catalogMotion";
import type { Question } from "../gameEvents";
import { mouthAt } from "./useLessonClock";

const content = resolve(process.cwd(), "../api/src/PipQuiz.Api/Content");
describe("catalog motion", () => {
  for (const folder of readdirSync(content)) {
    const files = readdirSync(resolve(content, folder)).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      const { activityId, items } = JSON.parse(readFileSync(resolve(content, folder, file), "utf8")) as { activityId: string; items: Question[] };
      it(`covers ${folder}/${file} with a demonstration and recorded hint`, () => {
        for (const item of items) {
          expect(demonstration(activityId, item), item.id).not.toBeNull();
          const clip = catalogLesson(item.hint).track.clips.look;
          expect(clip.audio, item.id).toBeTruthy();
          expect(clip.text).toBe(item.hint);
          expect(clip.duration).toBeGreaterThan(0);
          expect(clip.mouths?.length, item.id).toBeGreaterThan(0);
          for (const [start, end, pose] of clip.mouths ?? []) {
            expect(end).toBeGreaterThan(start);
            expect(end).toBeLessThanOrEqual(clip.duration);
            expect(mouthAt(clip, (start + end) / 2)).toBe(pose);
          }
          expect(mouthAt(clip, clip.duration)).toBe("closed");
        }
      });
    }
  }
  it("uses separate examples in memory and bonus games", () => {
    expect(demonstration("memory", { id: "x", prompt: "", hint: "", config: { sequence: ["red"] } })).toMatchObject({ values: ["red", "blue", "green", "yellow"] });
    expect(demonstration("pips", { id: "x", prompt: "", hint: "", example: { type: "multiplication", operands: [3, 4] } })).toMatchObject({ operation: "multiply", operands: [3, 4] });
  });
});
