import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Today from "./Today";

const hub: ComponentProps<typeof Today>["hub"] = {
  child: { id: "demo", displayName: "Alex", active: true, ageBand: "sprout", calmMode: false, soundOn: true },
  activities: [
    { activityId: "memory", title: "Memory Garden", bestStars: 3, levelsCleared: 1 },
    { activityId: "math", title: "Pirate Math", bestStars: 0, levelsCleared: 0 },
  ],
  plan: [
    { activityId: "memory", title: "Memory Garden", href: "/play/memory", done: true },
    { activityId: "math", title: "Pirate Math", href: "/play/math", done: false },
  ],
  avatar: null,
  totalStars: 3,
  studioStars: 24,
  studioUnlocked: false,
  badges: ["first-memory"],
};

it("shows the saved plan, rewards and first remaining activity without changing launch URLs", () => {
  const html = renderToStaticMarkup(
    <Today hub={hub} offer={<aside>Star Watch</aside>}><section>All activities</section></Today>,
  );
  expect(html).toContain("Today for Alex");
  expect(html).toContain("Star Watch");
  expect(html).toContain("All activities");
  expect(html).toContain("3 stars earned");
  expect(html).toContain("21 stars to go");
  expect(html).toContain("Finish a level in Math, Kindness");
  expect(html).toContain("First Memory");
  expect(html).toContain("Done today · Play again");
  expect(html).toMatch(/<a(?=[^>]*href="\/play\/math")(?=[^>]*data-next="true")[^>]*>/);
  expect(html).toContain('href="/play/memory"');
  expect(html).toContain('href="/hub?choose=1"');
});

it("keeps replay available after completion and offers no game for an empty plan", () => {
  const done = hub.plan.map(activity => ({ ...activity, done: true }));
  const complete = renderToStaticMarkup(<Today hub={{ ...hub, plan: done }}>{null}</Today>);
  expect(complete).toContain("Today is done");
  expect(complete).not.toContain('data-next="true"');
  expect(complete.match(/Play again/g)).toHaveLength(2);
  const empty = renderToStaticMarkup(<Today hub={{ ...hub, plan: [] }}>{null}</Today>);
  expect(empty).toContain("this age band");
  expect(empty).not.toContain("Today is done");
  expect(empty).not.toContain('href="/play/');
});
