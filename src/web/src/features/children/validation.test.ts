import { describe, expect, it } from "vitest";
import {
  AGE_BANDS,
  ageBandLabel,
  describeChildNameError,
  isAgeBand,
  normalizeChildName,
} from "./validation";

describe("normalizeChildName", () => {
  it("converts the typographic apostrophe to a straight one and trims", () => {
    expect(normalizeChildName("  O\u2019Brien  ")).toBe("O'Brien");
  });

  it("returns an empty string for whitespace only", () => {
    expect(normalizeChildName("   ")).toBe("");
  });
});

describe("describeChildNameError", () => {
  it("accepts letters, numbers, spaces, straight apostrophe, hyphen, and non-Latin letters", () => {
    expect(describeChildNameError("Alex")).toBeNull();
    expect(describeChildNameError("O'Brien")).toBeNull();
    expect(describeChildNameError("Jean-Luc")).toBeNull();
    expect(describeChildNameError("José")).toBeNull();
    expect(describeChildNameError("A1")).toBeNull();
    expect(describeChildNameError("Mary Jo")).toBeNull();
  });

  it("rejects empty, HTML, and 21 characters", () => {
    expect(describeChildNameError("")).toMatch(/enter a name/i);
    expect(describeChildNameError("<script>")).toMatch(/letters/i);
    expect(describeChildNameError("a".repeat(21))).toMatch(/at most 20/);
  });

  it("accepts 20 characters", () => {
    expect(describeChildNameError("a".repeat(20))).toBeNull();
  });
});

describe("age band helpers", () => {
  it("exposes exactly the two bands the API accepts", () => {
    expect(AGE_BANDS).toEqual(["sprout", "scout"]);
  });

  it("labels both bands with their age ranges", () => {
    expect(ageBandLabel("sprout")).toBe("Sprout (ages 7–9)");
    expect(ageBandLabel("scout")).toBe("Scout (ages 10–12)");
  });

  it("isAgeBand narrows to the allowed values", () => {
    expect(isAgeBand("sprout")).toBe(true);
    expect(isAgeBand("scout")).toBe(true);
    expect(isAgeBand("teen")).toBe(false);
    expect(isAgeBand("")).toBe(false);
  });
});
