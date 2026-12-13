import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/kindness/KindnessPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="kindness"
      names={["Please and thanks", "Taking turns", "Listening together"]}
      Game={Game}
    />
  );
}
