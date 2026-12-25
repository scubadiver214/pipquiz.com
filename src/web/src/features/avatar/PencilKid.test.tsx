import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import PencilKid, { starter } from "./PencilKid";

test("round glasses render two circular lenses, not the star frames", () => {
  const render = (glasses: string) =>
    renderToStaticMarkup(<PencilKid look={{ ...starter, glasses }} />);
  const round = render("glasses-round");
  const stars = render("glasses-star");
  expect(round.match(/<circle\b/g)).toHaveLength(2);
  expect(stars).not.toContain("<circle");
  expect(stars).toContain("M66 59L71 69");
  expect(round).not.toContain("M66 59L71 69");
});
