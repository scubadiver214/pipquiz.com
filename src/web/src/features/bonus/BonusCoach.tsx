import GameCoach from "../pip/GameCoach";
import type { GameChannel } from "../pip/gameEvents";
import { PipDock } from "../pip/PipProvider";

export type BonusPlayer = { id: string; ageBand: "sprout" | "scout" };

type Props = {
  player: BonusPlayer;
  calm: boolean;
  sound: boolean;
  channel: GameChannel;
  home: boolean;
  playing: boolean;
  pause: () => void;
  hint: () => void;
};

// Bonus games keep their own hint counters. No play session or puzzle data is uploaded to Pip.
export default function BonusCoach({ player, calm, sound, channel, home, playing, pause, hint }: Props) {
  if (home) return <PipDock side="left" />;
  if (!playing) return null;
  return (
    <GameCoach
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
