import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/stopgo/StopgoPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="stopgo"
      names={["Tap or wait", "Pick a picture", "Look closely"]}
      Game={Game}
    />
  );
}
