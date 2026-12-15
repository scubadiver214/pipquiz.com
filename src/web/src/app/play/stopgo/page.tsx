import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/stopgo/StopgoPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="stopgo"
      names={["Tap or wait", "Follow the cue", "Switch rules"]}
      Game={Game}
    />
  );
}
