import hints from "./hints.json";

const byQuestion: Record<string, readonly string[]> = hints;

export function storyHints(questionId?: string) {
  return questionId ? byQuestion[questionId] : undefined;
}
