import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/focus/FocusPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="focus"
      names={["Odd one out", "Picture search", "Spot the change"]}
      Game={Game}
    />
  );
}
