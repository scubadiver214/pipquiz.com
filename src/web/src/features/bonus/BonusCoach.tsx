import GameCoach from "../pip/GameCoach";
import { useQuery } from "@tanstack/react-query";
import { preferences } from "../pip/pipApi";
import type { GameChannel } from "../pip/gameEvents";
import { PipDock } from "../pip/PipProvider";

export type BonusPlayer = { id: string; ageBand: import("../children/validation").AgeBand };

type Props = {
  player: BonusPlayer;
  calm: boolean;
  sound: boolean;
  channel: GameChannel;
  home: boolean;
  playing: boolean;
  pause: () => void;
  hint: () => void;
  motionEnabled?: boolean;
  onMotionChange?: (active: boolean) => void;
};

export function useAnimatedBonusHints(player: BonusPlayer | null | undefined, calm: boolean, timed: boolean, enabled?: boolean) {
  const { data: prefs } = useQuery(preferences(player?.id ?? ""));
  return !!(player && enabled !== false && !calm && !timed &&
    prefs?.enabled && prefs.educationalHints && prefs.instructionalAnimations);
}

// Bonus games keep their own hint counters. No play session or puzzle data is uploaded to Pip.
export default function BonusCoach({ player, calm, sound, channel, home, playing, pause, hint, motionEnabled = true, onMotionChange }: Props) {
  if (home) return <PipDock side="left" />;
  if (!playing) return null;
  return (
    <GameCoach
      bonusMotion={motionEnabled}
      onMotionChange={onMotionChange}
      child={{ ...player, calmMode: calm, soundOn: sound }}
      channel={channel}
      mood="idle"
      busy={false}
      pause={pause}
      hint={async () => {
        hint();
        return true;
      }}
    />
  );
}
