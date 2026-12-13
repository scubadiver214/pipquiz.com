import { it, expect } from "vitest";
import { advance } from "./typewriter";
it("reveals one complete character or finishes on demand", () => {
  expect(advance("Hi", 0)).toBe("H");
  expect(advance("Hi", 0, true)).toBe("Hi");
  expect(advance("Hi", 0, false, true)).toBe("Hi");
  expect(advance("Hi", 0, false, false, 0)).toBe("Hi");
});
