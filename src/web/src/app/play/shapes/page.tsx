import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/shapes/ShapesPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="shapes"
      names={["Match the shadow", "Count the shapes", "Odd one out"]}
      Game={Game}
    />
  );
}
