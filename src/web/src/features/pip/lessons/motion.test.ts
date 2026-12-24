import { expect, it } from "vitest";
import { angleLesson, drawing } from "./Scissors";
import { counters, makeTen, progress } from "./tenFrame";
import { mouthAt } from "./useLessonClock";

it("moves only two of the five dots and fills the last two empty cells", () => {
  const before = counters(0);
  const after = counters(1);
  expect(before.filter((p) => p.x < 210)).toHaveLength(8);
  expect(after.filter((p) => p.x < 210)).toHaveLength(10);
  expect(after.slice(8, 10)).toEqual([
    { x: 150, y: 119 },
    { x: 190, y: 119 },
  ]);
  expect(after.slice(10)).toHaveLength(3);
  expect(after.slice(10)).toEqual(before.slice(10));
  expect(progress("fill", 0)).toBe(0);
  expect(progress("fill", 1.4)).toBe(1);
  expect(progress("left", 0)).toBe(1);
  expect(Object.values(makeTen.next).filter((b) => b === "fill" || b === "left")).toEqual(["fill", "left"]);
});

it("uses word timing for each voiced cue and closes the mouth during silence", () => {
  for (const lesson of [angleLesson, makeTen]) {
    let start = 0;
    for (const clip of Object.values(lesson.track.clips)) {
      expect(clip.start).toBeCloseTo(start, 3);
      expect(clip.words).toHaveLength(clip.text.split(" ").length);
      expect(mouthAt(clip, 0)).toBe("closed");
      expect(mouthAt(clip, clip.speech)).toBe("closed");
      expect(clip.duration).toBeGreaterThan(clip.speech);
      for (const [from, to, mouth] of clip.words) {
        expect(to).toBeGreaterThan(Number(from));
        expect(to).toBeLessThanOrEqual(clip.speech);
        expect(mouthAt(clip, (Number(from) + Number(to)) / 2)).toBe(mouth);
      }
      start += clip.duration;
    }
  }
});

it("anchors the arc, extension and rotation to the matching word", () => {
  for (const [beat, key] of [
    ["opening", "trace"],
    ["stretch", "extension"],
    ["open", "rotation"],
  ] as const) {
    const clip = angleLesson.track.clips[beat];
    const word = clip.text.split(" ").findIndex((s) => s.startsWith(beat));
    const start = Number(clip.words[word][0]);
    expect(drawing(beat, start)[key]).toBe(0);
    expect(drawing(beat, start + 0.08)[key]).toBeGreaterThan(0);
    expect(drawing(beat, clip.duration)[key]).toBe(1);
  }
});
