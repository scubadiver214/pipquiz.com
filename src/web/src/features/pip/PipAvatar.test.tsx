import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import PipAvatar from "./PipAvatar";

it("keeps clips and paint servers private to each layered actor", () => {
  const markup = renderToStaticMarkup(
    <>
      <PipAvatar state="talking" reduced={false} size={68} />
      <PipAvatar state="encouraging" reduced={false} size={120} />
    </>,
  );
  const ids = Array.from(markup.matchAll(/ id="([^"]+)"/g), (match) => match[1]);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) expect(markup).toContain("url(#" + id + ")");
  for (const part of [
    "pencil-body",
    "eraser",
    "glasses-left",
    "glasses-right",
    "letter-p",
    "letter-q",
    "left-arm",
    "right-arm",
    "thumb",
    "index",
    "eyebrow-right",
    "pupil-left",
    "tongue",
    "mitten",
    "mouth",
    "pencil-tip",
  ])
    expect(markup).toContain('data-part="' + part + '"');
});

it("renders a decorative still image in calm mode and nothing once hidden", () => {
  const still = renderToStaticMarkup(<PipAvatar state="celebrating" size={68} reduced />);
  expect(still).toContain('aria-hidden="true"');
  expect(still).toContain('data-still="true"');
  expect(still).toContain('data-pip-state="idle"');
  expect(renderToStaticMarkup(<PipAvatar state="hidden" size={64} reduced={false} />)).toBe("");
});
