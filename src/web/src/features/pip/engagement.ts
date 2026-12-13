import { pipConfig } from "./pipConfig";
import type { Preferences } from "./pipApi";
type State = {
  preferences: Preferences | null;
  calm: boolean;
  reduced: boolean;
  path: string;
  open: boolean;
  composing: boolean;
  now: number;
  lastInput: number;
  lastAppearance: number | null;
  gap: number;
  returning: boolean;
  count?: number;
  manual?: boolean;
};
export function next(state: State) {
  const { preferences: p, now, lastAppearance, gap } = state;
  if (!p?.enabled) return { mode: "hidden" } as const;
  if (state.open || state.composing) return { mode: "launcher" } as const;
  if (state.manual) return { mode: "appear", trigger: "manual" } as const;
  if (
    state.path !== "/hub" ||
    (state.count ?? 0) >= pipConfig.maxAppearances ||
    !p.randomAppearances ||
    !p.friendlyCheckIns ||
    p.preset === "quiet" ||
    state.calm ||
    state.reduced ||
    p.animations === "reduced" ||
    (p.dismissedUntil && Date.parse(p.dismissedUntil) > now) ||
    (lastAppearance !== null && now - lastAppearance < gap)
  )
    return { mode: "launcher" } as const;
  if (state.returning) return { mode: "appear", trigger: "return" } as const;
  if (p.breakReminders && now - state.lastInput >= pipConfig.idle)
    return { mode: "appear", trigger: "idle" } as const;
  if ((p.gameRecommendations || p.breakReminders) && lastAppearance !== null && now - lastAppearance >= gap)
    return {
      mode: "appear",
      trigger: p.gameRecommendations ? "recommendation" : "idle",
    } as const;
  return { mode: "launcher" } as const;
}
