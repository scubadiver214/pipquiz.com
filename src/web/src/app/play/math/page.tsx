import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/math/MathPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="math"
      names={["Gold coins", "Treasure chest", "Captain’s challenge"]}
      Game={Game}
    />
  );
}
