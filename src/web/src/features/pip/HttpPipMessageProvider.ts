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
  "dismissal",
]);

function label(value: unknown, max = 140) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function fields(value: unknown, keys: string[]) {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function uuid(value: unknown) {
  return typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
}

export function validatedTurn(value: unknown): Turn {
  const turn = value as Turn;
  const lesson = parseLesson(turn?.instructionalVisualization);
  if (
    !fields(turn, [
      "conversationId",
      "message",
      "intent",
      "animation",
      "done",
      "action",
      "quickReplies",
      "instructionalVisualization",
    ]) ||
    !uuid(turn.conversationId) ||
    !fields(turn.message, ["id", "body"]) ||
    !label(turn.message.body) ||
    !uuid(turn.message.id) ||
    !intents.has(turn.intent) ||
    !isPipState(turn.animation) ||
    ["hidden", "leaving"].includes(turn.animation) ||
    typeof turn.done !== "boolean" ||
    !Array.isArray(turn.quickReplies) ||
    turn.quickReplies.length > 3 ||
    (turn.done && turn.quickReplies.length !== 0) ||
    !turn.quickReplies.every((q) => fields(q, ["id", "label"]) && label(q.id, 40) && label(q.label, 80)) ||
    new Set(turn.quickReplies.map((q) => q.id)).size !== turn.quickReplies.length ||
    (turn.action !== null &&
      (!fields(turn.action, ["href", "label"]) ||
        turn.action.href !== "/#activities" ||
        !label(turn.action.label, 80))) ||
    (turn.intent === "dismissal" && (!turn.done || turn.action !== null)) ||
    (turn.intent === "visualization" && !lesson) ||
    (turn.instructionalVisualization !== null &&
      (!lesson ||
        !["visualization", "practice"].includes(turn.intent) ||
        !["counting", "addition", "subtraction", "multiplication", "division"].includes(lesson.type)))
  ) {
    throw new Error("Invalid Pip response");
  }
  return turn;
}

export const HttpPipMessageProvider = {
  start: (id: string, trigger: Trigger, signal: AbortSignal) =>
    pipApi(id, "conversations", "POST", { trigger }, signal).then(validatedTurn),
  send: (id: string, conversationId: string, reply: Reply, signal: AbortSignal) =>
    pipApi(id, "conversations/" + conversationId + "/messages", "POST", reply, signal).then((value) => {
      const turn = validatedTurn(value);
      if (turn.conversationId !== conversationId) throw new Error("Unexpected Pip conversation");
      return turn;
    }),
};
