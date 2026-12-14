import { readProblemMessage } from "../auth/problemDetails";
import type { PipState } from "./pipState";
import type { Frequency } from "./pipConfig";
export type Preferences = {
  enabled: boolean;
  preset: "quiet" | "coach" | "friendly" | "custom";
  educationalHints: boolean;
  instructionalAnimations: boolean;
  friendlyCheckIns: boolean;
  breakReminders: boolean;
  sound: boolean;
  narration: boolean;
  microphone: boolean;
  freeText: boolean;
  aiConversations: boolean;
  retentionDays: number;
  preferredHelp: "clue" | "visual" | null;
  preferredHelpByActivity?: Record<string, "clue" | "visual">;
  randomAppearances: boolean;
  achievementCelebrations: boolean;
  gameRecommendations: boolean;
  persistHistory: boolean;
  animations: "full" | "reduced";
  frequency: Frequency;
  dismissedUntil: string | null;
  recentStarterIds: string[];
};
export type Trigger = "return" | "idle" | "manual" | "recommendation" | "celebrate" | "milestone";
export type Conversation = { id: string; trigger: Trigger; startedAt: string };
export type Assistance = {
  sessionId: string;
  itemId: string;
  activityId: string;
  title: string;
  level: number;
  kind: "clue" | "visual";
  createdAt: string;
  offeredAt: string | null;
  acceptedAt: string | null;
  declinedAt: string | null;
  solvedAt: string | null;
};
export type Transcript = Conversation & { messages: { id: string; sender: string; body: string }[] };
export type Turn = {
  intent: string;
  animation: PipState;
  instructionalVisualization: unknown;
  conversationId: string;
  message: { id: string; body: string };
  quickReplies: { id: string; label: string }[];
  action: null | { href: string; label: string };
  done: boolean;
};
export async function pipApi<T>(
  id: string,
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch("/api/pip/children/" + id + "/" + path, {
    method,
    cache: "no-store",
    signal,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await readProblemMessage(res, "Could not reach Pip. Please try again."));
  return res.status === 204 ? (undefined as T) : res.json();
}
export const preferences = (id: string) => ({
  queryKey: ["pip", "preferences", id],
  queryFn: () => pipApi<Preferences>(id, "preferences"),
  enabled: !!id,
  refetchOnWindowFocus: "always" as const,
  retry: false as const,
});
