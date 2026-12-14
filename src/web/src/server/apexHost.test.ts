import { expect, it } from "vitest";
import { wwwRedirect } from "./apexHost";

it("sends the apex host to www and keeps the path and query", () => {
  expect(wwwRedirect("pipquiz.com", "http://pipquiz.com/verify?token=abc")).toBe(
    "https://www.pipquiz.com/verify?token=abc",
  );
  expect(wwwRedirect("www.pipquiz.com", "https://www.pipquiz.com/verify")).toBeNull();
  expect(wwwRedirect("localhost", "http://localhost:3000/verify")).toBeNull();
});
