import { describe, expect, it } from "vitest";
import { answer, isTopic, matchTopic, suggestions, type Topic } from "./topics";
import { append, type Thread } from "./thread";

describe("site navigation", () => {
  it.each([
    ["Where do I start a chat with Pip?", "talk"],
    ["Where are Pip’s settings?", "pipSettings"],
    ["Can I type a message to Pip?", "typing"],
    ["Where is my child's progress?", "reports"],
    ["Stop weekly email reports", "weekly"],
    ["How do I switch profiles?", "players"],
    ["Where is Pip's chat history?", "history"],
    ["Can I play without an account?", "bonus"],
    ["I forgot my password", "password"],
    ["Is my email confirmed?", "verify"],
    ["Let me play Pips Math Puzzle", "puzzle"],
    ["play math", "math"],
    ["How do I go back to the hub?", "games"],
    ["Dress my avatar", "avatar"],
    ["not a destination", "unknown"],
  ])("matches %s", (question, topic) => {
    expect(matchTopic(question)).toBe(topic);
  });

  it("routes to the next available step for each audience", () => {
    expect(answer("reports", "guest").links.map((l) => l.href)).toEqual(["/login", "/register"]);
    expect(answer("reports", "parent").links[0].href).toBe("/account");
    expect(answer("reports", "setup").links[0].href).toBe("/account/reports");
    expect(answer("math", "setup").links[0].href).toBe("/account#children");
    expect(answer("math", "verified").links[0].href).toBe("/play/math");
    expect(answer("verify", "verified").text).toContain("Your email is confirmed");
    expect(suggestions("/account", "verified")).toContain("typing");
    expect(suggestions("/hub", "verified", "reports")).toContain("weekly");
  });

  it("recognizes each named activity and sends players to the level picker", () => {
    const games = [
      "focus",
      "math",
      "shapes",
      "logic",
      "kindness",
      "story",
      "memory",
      "hands",
      "pencil",
      "stopgo",
    ] as const;
    for (const game of games) {
      const result = answer(game, "verified");
      expect(matchTopic(result.question)).toBe(game);
      expect(result.links[0].href).toBe("/play/" + game);
    }
  });

  it("only accepts known topics from storage and keeps the most recent 20", () => {
    for (const invalid of [null, 42, "constructor", "__proto__", "/account", "secret"]) {
      expect(isTopic(invalid)).toBe(false);
    }
    let thread: Thread = { open: true, topics: ["players"] };
    const changes: Topic[] = Array(19).fill("games");
    for (const topic of changes) thread = append(thread, topic);
    expect(append(thread, "stars").topics).toEqual([...changes, "stars"]);
  });
});
