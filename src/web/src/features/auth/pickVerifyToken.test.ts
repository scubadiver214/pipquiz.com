import { describe, expect, it } from "vitest";
import { pickVerifyToken } from "./pickVerifyToken";

describe("pickVerifyToken", () => {
  it("returns a non-empty string unchanged", () => {
    expect(pickVerifyToken("abc.def")).toBe("abc.def");
  });

  it("returns null for an empty string, undefined, or a non-array of empties", () => {
    expect(pickVerifyToken("")).toBeNull();
    expect(pickVerifyToken(undefined)).toBeNull();
    expect(pickVerifyToken([""])).toBeNull();
  });

  it("picks the first entry when the key appears twice", () => {
    expect(pickVerifyToken(["first", "second"])).toBe("first");
  });

  it("returns null for an empty array", () => {
    expect(pickVerifyToken([])).toBeNull();
  });
});
