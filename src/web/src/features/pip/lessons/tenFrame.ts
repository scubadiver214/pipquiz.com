import { ease, mix } from "../pipRig";
import track from "./makeTenCue.json";
import type { Lesson } from "./useLessonClock";

export const makeTen: Lesson = {
  track,
  start: "rise",
  next: { rise: "look", look: "fill", fill: "left", left: "ask", ask: "fold" },
};
export function progress(beat: string, t: number) {
  if (beat === "fill") return ease(t, track.clips.fill.markers.fill, 1.22);
  return ["left", "ask", "fold"].includes(beat) ? 1 : 0;
}
export function counters(fill: number) {
  return Array.from({ length: 13 }, (_, i) => {
    const home = { x: 30 + (i % 5) * 40, y: 79 + Math.floor(i / 5) * 40 };
    if (i < 8) return home;
    const x = 246 + ((i - 8) % 2) * 41;
    const y = 59 + Math.floor((i - 8) / 2) * 40;
    return i < 10 ? { x: mix(x, home.x, fill), y: mix(y, home.y, fill) } : { x, y };
  });
}
