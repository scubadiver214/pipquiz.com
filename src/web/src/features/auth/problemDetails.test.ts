import { describe, expect, it } from "vitest";
import { parseProblemDetail } from "./problemDetails";

describe("parseProblemDetail", () => {
  it("prefers detail over title", () => {
    expect(
      parseProblemDetail(
        { title: "Invalid", status: 400, detail: "Password must be at least 10 characters." },
        "fallback",
      ),
    ).toBe("Password must be at least 10 characters.");
  });

  it("falls back to title when detail is missing", () => {
    expect(parseProblemDetail({ title: "Unauthorized", status: 401 }, "fallback")).toBe(
      "Unauthorized",
    );
  });

  it("returns the fallback for null, undefined, non-objects, and empty strings", () => {
    expect(parseProblemDetail(null, "fallback")).toBe("fallback");
    expect(parseProblemDetail(undefined, "fallback")).toBe("fallback");
    expect(parseProblemDetail("", "fallback")).toBe("fallback");
    expect(parseProblemDetail(42, "fallback")).toBe("fallback");
    expect(parseProblemDetail({ detail: "" }, "fallback")).toBe("fallback");
  });
});
