import { afterEach, expect, test, vi } from "vitest";
import { createGameEvents } from "../pip/gameEvents";
import { trackActivity } from "./activity";
import { duration, shift } from "./model";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("calendar offsets count local dates even at daylight saving boundaries", () => {
  expect(shift("2026-03-09", -6)).toBe("2026-03-03");
  expect(shift("2026-11-02", -6)).toBe("2026-10-27");
  expect(shift("2024-03-01", -1)).toBe("2024-02-29");
  expect(duration(null)).toBe("—");
  expect(duration(0)).toBe("0s");
});

test("samples exclude hidden time and breaks and stop counting after thirty idle seconds", () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal("document", doc);
  const records: { kind: string; seconds: number; active: number }[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => records.push(JSON.parse(String(init.body))));
  const game = createGameEvents("math", 1);
  const stop = trackActivity(game);
  game.start({ id: "one", prompt: "private question", hint: "private hint" }, { sessionId: "example" });
  vi.advanceTimersByTime(40000);
  doc.dispatchEvent(new Event("keydown"));
  vi.advanceTimersByTime(3000);
  game.pause(true);
  vi.advanceTimersByTime(25000);
  game.pause(false);
  vi.advanceTimersByTime(2000);
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(40000);
  stop();
  expect(records.map((r) => [r.kind, r.seconds, r.active])).toEqual([
    ["pulse", 20, 20],
    ["pulse", 20, 10],
    ["pause", 3, 3],
    ["return", 0, 0],
    ["pulse", 2, 2],
  ]);
  expect(JSON.stringify(records)).not.toContain("private");
});
