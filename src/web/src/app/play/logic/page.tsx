import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/logic/LogicPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="logic"
      names={["What comes next?", "Pattern detective", "Sail the maze"]}
      Game={Game}
    />
  );
}
