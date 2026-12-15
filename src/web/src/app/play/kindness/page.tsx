import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/kindness/KindnessPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="kindness"
      names={["At the table", "Working together", "Tough choices"]}
      Game={Game}
    />
  );
}
