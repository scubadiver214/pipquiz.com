import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/memory/MemoryPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="memory"
      names={["First blooms", "Growing garden", "Flower trail"]}
      Game={Game}
    />
  );
}
