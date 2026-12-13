import { pipApi, type Trigger, type Turn } from "./pipApi";
import { isPipState } from "./pipState";
import { parseLesson } from "./lessons/lessonSpec";

export type Reply = { text: string } | { quickReplyId: string };
const intents = new Set([
  "conversation",
  "encouragement",
  "hint",
  "visualization",
  "celebration",
  "trivia",
  "joke",
  "riddle",
  "break",
  "recommendation",
  "practice",
  "story",
  "safety",
]);

function label(value: unknown, max = 140) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

export function validatedTurn(value: unknown): Turn {
  const turn = value as Turn;
  if (
    !turn ||
    !label(turn.conversationId, 36) ||
    !/^[a-f0-9-]{36}$/i.test(turn.conversationId) ||
    !label(turn.message?.body) ||
    !label(turn.message.id, 36) ||
    !intents.has(turn.intent) ||
    !isPipState(turn.animation) ||
    ["hidden", "leaving"].includes(turn.animation) ||
    typeof turn.done !== "boolean" ||
    !Array.isArray(turn.quickReplies) ||
    turn.quickReplies.length > 3 ||
    !turn.quickReplies.every((q) => label(q?.id, 40) && label(q.label, 80)) ||
    (turn.action !== null && (turn.action?.href !== "/#activities" || !label(turn.action.label, 80))) ||
    (turn.instructionalVisualization !== null && !parseLesson(turn.instructionalVisualization))
  ) {
    throw new Error("Invalid Pip response");
  }
  return turn;
}

export const HttpPipMessageProvider = {
  start: (id: string, trigger: Trigger, signal: AbortSignal) =>
    pipApi(id, "conversations", "POST", { trigger }, signal).then(validatedTurn),
  send: (id: string, conversationId: string, reply: Reply, signal: AbortSignal) =>
    pipApi(id, "conversations/" + conversationId + "/messages", "POST", reply, signal).then(validatedTurn),
};
