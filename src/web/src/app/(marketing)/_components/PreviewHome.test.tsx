import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import PreviewHome from "./PreviewHome";

// Vitest runs without the Next.js path aliases.
vi.mock("@/components/Icon", () => import("../../../components/Icon"));
vi.mock("@/features/bonus/BonusSection", () => import("../../../features/bonus/BonusSection"));
vi.mock("@/features/pattern-lab/Tile", () => import("../../../features/pattern-lab/Tile"));
vi.mock("@/features/pip/PipArt", () => import("../../../features/pip/PipArt"));
vi.mock("@/features/pip/pipRig", () => import("../../../features/pip/pipRig"));
vi.mock("@/features/tour/TourButton", () => import("../../../features/tour/TourButton"));

it.each([
  ["guest", "/register", "Get started"],
  ["parent", "/account", "Finish setup"],
  ["setup", "/hub?choose=1", "Choose a player"],
  ["verified", "/hub", "Play today’s games"],
] as const)("keeps the %s homepage connected to the right next step", (audience, start, label) => {
  const html = renderToStaticMarkup(
    <PreviewHome audience={audience} start={start} catalog={<section id="activities" />} />,
  );
  expect(html).toContain('href="' + start + '">' + label);
  expect(html).toContain('href="#activities"');
  expect(html).toContain('href="/bonus/pattern-lab"');
  expect(html).toContain('href="/bonus/pips-math-puzzle"');
  expect(html).toContain('id="how-it-works"');
  expect(html).toContain('id="for-parents"');
  expect(html).toContain("Example from the tour");
  if (audience === "guest") expect(html).not.toContain('href="/account');
});
