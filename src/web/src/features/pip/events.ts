export const pipEvents = new EventTarget();
export class PipHistoryDeleted extends Event {
  constructor(
    readonly childId: string,
    readonly conversationId?: string,
  ) {
    super("PIP_HISTORY_DELETED");
  }
}
export const celebrations = [
  "GAME_COMPLETED",
  "HIGH_SCORE_ACHIEVED",
  "ACHIEVEMENT_UNLOCKED",
  "LEARNING_MILESTONE_REACHED",
] as const;
export const userIdle = "USER_IDLE";
