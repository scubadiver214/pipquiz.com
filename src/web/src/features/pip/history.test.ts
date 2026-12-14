import { it, expect } from "vitest";
import { helpSessionLabel, triggerLabel, localRange, localTime } from "./history";
it("labels idle and requested talks together", () => {
  expect(triggerLabel("idle")).toBe(triggerLabel("manual"));
  expect(triggerLabel("return")).toBe("Daily check-in");
  expect(localTime("2026-05-14T13:00:00")).toContain("afternoon");
});
it("includes the entire local end day across a time change", () => {
  const params = new URLSearchParams(localRange("2026-03-07", "2026-03-08"));
  expect(params.get("from")).toBe(new Date(2026, 2, 7).toISOString());
  expect(params.get("to")).toBe(new Date(2026, 2, 9).toISOString());
});
it("distinguishes repeat visits to a level within the same afternoon", () => {
  const first = { title: "Pirate Math", level: 1, createdAt: "2026-05-14T13:00:00" };
  expect(helpSessionLabel(first)).toContain("Pirate Math · Level 1");
  expect(helpSessionLabel(first)).not.toBe(helpSessionLabel({ ...first, createdAt: "2026-05-14T13:15:00" }));
});
