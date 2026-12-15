import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import Report from "./Report";
import type { Completed } from "./history";

const initial: Completed = {
  id: "first", child: "a", day: "2026-09-01", form: "A",
  setup: { task: "v1", scoring: "v1", band: "6–8", device: "Tablet",
    input: "Touch", language: "English", presentation: "Standard", zone: "America/Detroit" },
  counts: { first: { stars: 8, moons: 1 }, last: { stars: 5, moons: 1 } },
};

test("only this child's series appear, each with its own baseline and no connecting line", () => {
  const sibling = { ...initial, id: "other", child: "b", day: "2026-09-02" };
  const changed = { ...initial, id: "second", day: "2026-09-04", setup: { ...initial.setup, input: "Keyboard" } };
  const html = renderToStaticMarkup(
    <Report child="a" name="Sam" runs={[initial, sibling, changed]} today={changed.day} />,
  );
  expect(html).not.toContain("Sep 2, 2026");
  expect(html).toContain("Earlier setup");
  expect(html).toContain("Keyboard");
  expect(html).toContain("Touch");
  expect(html.match(/My starting score/g)).toHaveLength(2);
  expect(html).not.toContain("<line ");
  expect(html).not.toContain("Difference");
});

test("a missed week breaks lines and an extreme round retains counts without a delta", () => {
  const none = { stars: 0, moons: 0 };
  const later = { ...initial, id: "second", day: "2026-09-15", counts: { first: none, last: none } };
  const html = renderToStaticMarkup(
    <Report child="a" name="Sam" runs={[initial, later]} today={later.day} />,
  );
  expect(html).not.toContain("<line ");
  expect(html).toContain("0/20 (0%)");
  expect(html).toContain("Check the controls");
  expect(html).not.toContain("percentage points");
});
