import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/hands/HandsPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="hands"
      names={["Side to side", "Reverse order", "Switch sides"]}
      Game={Game}
    />
  );
}
