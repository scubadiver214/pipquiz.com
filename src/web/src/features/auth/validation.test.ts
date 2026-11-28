import { describe, expect, it } from "vitest";
import {
  describeDisplayNameError,
  describeEmailError,
  describePasswordError,
  normalizeDisplayName,
} from "./validation";

describe("describeEmailError", () => {
  it("accepts a plain address", () => {
    expect(describeEmailError("parent@example.com")).toBeNull();
  });

  it("rejects an empty field and whitespace-only input", () => {
    expect(describeEmailError("")).toMatch(/enter your email/i);
    expect(describeEmailError("   ")).toMatch(/enter your email/i);
  });

  it("rejects an address without a dot in the domain or without an @", () => {
    expect(describeEmailError("parent@example")).toMatch(/valid email/i);
    expect(describeEmailError("not-an-email")).toMatch(/valid email/i);
  });

  it("rejects two @ signs and a space inside the address", () => {
    expect(describeEmailError("a@b@example.com")).toMatch(/valid email/i);
    expect(describeEmailError("pat parent@example.com")).toMatch(/valid email/i);
  });

  it("ignores spaces around the address", () => {
    expect(describeEmailError("  parent@example.com  ")).toBeNull();
  });

  it("rejects longer than 254 characters", () => {
    const longEmail = "a".repeat(250) + "@b.co";
    expect(describeEmailError(longEmail)).toMatch(/too long/i);
  });
});

describe("describePasswordError", () => {
  it("accepts a password of 10 to 72 characters", () => {
    expect(describePasswordError("a".repeat(10))).toBeNull();
    expect(describePasswordError("a".repeat(72))).toBeNull();
  });

  it("rejects 9 characters and 73 characters", () => {
    expect(describePasswordError("a".repeat(9))).toMatch(/at least 10/);
    expect(describePasswordError("a".repeat(73))).toMatch(/at most 72/);
  });
});

describe("display name helpers", () => {
  it("converts the typographic apostrophe to a straight one", () => {
    expect(normalizeDisplayName("O\u2019Brien")).toBe("O'Brien");
  });

  it("accepts letters, numbers, spaces, straight apostrophe, and hyphen", () => {
    expect(describeDisplayNameError("Pat Parent")).toBeNull();
    expect(describeDisplayNameError("O'Brien")).toBeNull();
    expect(describeDisplayNameError("Jean-Luc")).toBeNull();
    expect(describeDisplayNameError("José")).toBeNull();
    expect(describeDisplayNameError("A1")).toBeNull();
  });

  it("rejects an empty name, HTML, and 41 characters", () => {
    expect(describeDisplayNameError("")).toMatch(/enter a name/i);
    expect(describeDisplayNameError("<script>")).toMatch(/letters/i);
    expect(describeDisplayNameError("a".repeat(41))).toMatch(/at most 40/);
  });
});
