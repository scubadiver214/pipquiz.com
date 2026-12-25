import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Diagram from "./Diagram";
import Lesson from "./Lesson";
import { coinWalkthrough } from "./GuidedCoins";
import { examples, lessonSteps, parseLesson, practiceSpec, type Spec, type LessonType } from "./lessonSpec";
import { clockAngles, equalShare, practiceAnswer, practiceChoices } from "./practice";
import { localEnglishVoice } from "./ReadAloud";

it("rejects arbitrary fields, invalid arithmetic and out-of-range enumerations before rendering", () => {
  for (const spec of [
    null,
    45,
    {},
    { type: "__proto__", operands: [2] },
    { type: "counting", operands: [1, 3] },
    { type: "counting", operands: ["5"] },
    { type: "counting", operands: Array(1) },
    { type: "counting", operands: [-1] },
    { type: "addition", operands: [3, 1.3] },
    { type: "addition", operands: [4, 5], html: "<iframe>" },
    { type: "addition", operands: [4, 5], revealAnswer: true },
    { type: "addition", operands: [11, 10] },
    { type: "subtraction", operands: [3, 7] },
    { type: "multiplication", operands: [7, 9] },
    { type: "division", operands: [5, 0] },
    { type: "division", operands: [5, 2] },
    { type: "fraction", operands: [7, 3] },
    { type: "shape", operands: [999] },
    { type: "clock", operands: [5, 60] },
    { type: "clock", operands: [5, 32] },
    { type: "money", operands: [0, 0, 0, 0] },
    { type: "sequence", operands: [2, 0] },
    { type: "letter", operands: [26] },
  ]) {
    expect(parseLesson(spec)).toBeNull();
    expect(renderToStaticMarkup(<Lesson spec={spec} narration reduced />)).toBe("");
  }
});

it("renders each authored sequence with exactly one matching practice answer", () => {
  const expected: Record<LessonType, string> = {
    counting: "5",
    addition: "7",
    subtraction: "5",
    multiplication: "12",
    division: "4",
    numberLine: "7",
    blocks: "8",
    tenFrame: "7",
    fraction: "3/8",
    placeValue: "34",
    array: "12",
    bond: "8",
    missing: "4",
    pattern: "triangle",
    shape: "triangle",
    clock: "3:30",
    money: "53",
    memory: "triangle",
    sequence: "8",
    spelling: "cat",
    letter: "d",
  };
  for (const [type, { operands }] of Object.entries(examples)) {
    const spec = parseLesson({ type, operands })!;
    expect(spec).toBeTruthy();
    const sprout = parseLesson(practiceSpec(spec.type, false))!;
    expect(practiceChoices(sprout)).toContain(practiceAnswer(sprout));
    expect(practiceChoices(sprout).length).toBeLessThanOrEqual(3);
    const answer = expected[spec.type];
    expect(practiceAnswer(spec)).toBe(answer);
    const choices = practiceChoices(spec);
    expect(choices).toContain(answer);
    expect(new Set(choices).size).toBe(choices.length);
    const steps = lessonSteps(spec, true);
    for (const [step, text] of steps.entries()) {
      expect(text.length).toBeGreaterThan(0);
      const frame = renderToStaticMarkup(
        <Diagram spec={spec} step={step} final={step === steps.length - 1} practice />,
      );
      expect(frame.length).toBeGreaterThan(0);
    }
  }
});

it("fits arithmetic boundaries and accurately moves clock hands", () => {
  expect(practiceAnswer({ type: "subtraction", operands: [4, 4] })).toBe("0");
  expect(practiceAnswer({ type: "addition", operands: [12, 8] })).toBe("20");
  expect(practiceAnswer({ type: "multiplication", operands: [6, 5] })).toBe("30");
  expect(clockAngles(12, 0)).toEqual({ hour: 0, minute: 0 });
  expect(clockAngles(3, 30)).toEqual({ hour: 105, minute: 180 });
});

it("joins and removes the right number of counters without printing any live answer", () => {
  const add: Spec = { type: "addition", operands: [4, 3] };
  const take: Spec = { type: "subtraction", operands: [8, 3] };
  const frame = (spec: Spec, step: number) =>
    renderToStaticMarkup(<Diagram spec={spec} step={step} final={step === 3} practice={false} />);
  expect(frame(add, 0).match(/data-object="coin"/g)).toHaveLength(4);
  expect(frame(add, 2).match(/data-motion="join"/g)).toHaveLength(3);
  expect(frame(take, 0).match(/data-object="coin"/g)).toHaveLength(8);
  expect(frame(take, 2).match(/data-motion="away"/g)).toHaveLength(3);
  for (const spec of [add, take]) {
    const markup = frame(spec, 3);
    expect(markup.match(/aria-label="Mark a coin"/g)).toHaveLength(Number(practiceAnswer(spec)));
    expect(markup).not.toContain(">" + practiceAnswer(spec) + "<");
    expect(lessonSteps(spec, false).join(" ")).not.toContain(practiceAnswer(spec));
  }
});

it("limits sharing to equal rounds and never duplicates the last apple", () => {
  let baskets = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    baskets = equalShare(baskets, 2, 12);
    expect(equalShare(baskets, 2, 12)).toBe(baskets);
    baskets = equalShare(baskets, 1, 12);
    baskets = equalShare(baskets, 0, 12);
  }
  expect(baskets).toEqual([4, 4, 4]);
  expect(equalShare(baskets, 0, 12)).toBe(baskets);
});

it("keeps reduced motion in step mode and hides narration when disabled", () => {
  const page = renderToStaticMarkup(
    <Lesson spec={{ type: "counting", operands: [2] }} reduced narration={false} />,
  );
  expect(page).toContain('data-still="true"');
  expect(page).toContain(">Play<");
  expect(page).not.toContain("Listen");
});

it("never falls back to remote voices", () => {
  const remote = { lang: "en-US", localService: false } as SpeechSynthesisVoice;
  const local = { lang: "en-GB", localService: true } as SpeechSynthesisVoice;
  expect(localEnglishVoice([remote])).toBeUndefined();
  expect(localEnglishVoice([remote, local])).toBe(local);
});

it("waits for the first group before adding coins and asks the child to answer on the board", () => {
  const spec: Spec = { type: "addition", operands: [3, 2] };
  expect(coinWalkthrough(spec, [1, 0]).coins).toEqual(["counted", "counted", "count"]);
  expect(coinWalkthrough(spec, [1, 0, 2]).coins).toEqual(["counted", "counted", "counted", "count", "count"]);
  const done = coinWalkthrough(spec, [1, 0, 2, 4, 3]);
  expect(done.coins.every((coin) => coin === "counted")).toBe(true);
  expect(done.line).toContain("Choose your answer in the game");
  expect(done.line).not.toMatch(/five|\d/i);
});

it("keeps the remaining coins out of reach until every ringed coin is taken away", () => {
  const spec: Spec = { type: "subtraction", operands: [4, 2] };
  expect(coinWalkthrough(spec, [3]).coins).toEqual(["wait", "wait", "take", "gone"]);
  expect(coinWalkthrough(spec, [3, 2]).coins).toEqual(["count", "count", "gone", "gone"]);
  expect(coinWalkthrough(spec, [3, 2, 0, 1]).coins).toEqual(["counted", "counted", "gone", "gone"]);
  const empty = coinWalkthrough({ type: "subtraction", operands: [2, 2] }, [1, 0]);
  expect(empty.coins).toEqual(["gone", "gone"]);
  expect(empty.line).toContain("Choose your answer in the game");
  expect(empty.line).not.toMatch(/zero|\d/i);
});

it("keeps interactive guidance child-paced and separate from ordinary playback and practice", () => {
  const spec: Spec = { type: "counting", operands: [2] };
  const page = renderToStaticMarkup(<Lesson spec={spec} guided reduced narration={false} />);
  expect(page).toContain('data-guided="true"');
  expect(page).toContain('data-still="true"');
  expect(page.match(/aria-label="Count a coin"/g)).toHaveLength(2);
  expect(page).toContain("Start over");
  expect(page).not.toMatch(/Listen|Pause|Next step|two|>2</i);
  expect(coinWalkthrough(spec, [0, 1]).line).toContain("Choose your answer in the game");
  expect(renderToStaticMarkup(<Lesson spec={spec} guided reduced narration />)).not.toContain("Listen");
  expect(renderToStaticMarkup(<Lesson spec={spec} guided practice reduced narration />)).toContain(">Play<");
  expect(renderToStaticMarkup(<Lesson spec={{ ...spec, reveal: true }} guided reduced narration />)).toBe("");
});
