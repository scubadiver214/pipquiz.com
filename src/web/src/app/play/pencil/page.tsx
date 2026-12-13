import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/pencil/PencilPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="pencil"
      names={["Over the hill", "Zigzag trail", "Around the loop"]}
      Game={Game}
    />
  );
}
