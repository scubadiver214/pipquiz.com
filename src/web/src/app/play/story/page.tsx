import ActivityPage, { type LevelQuery } from "@/features/play/ActivityPage";
import Game from "@/features/story/StoryPlay";

export default function Page({ searchParams }: LevelQuery) {
  return (
    <ActivityPage
      searchParams={searchParams}
      activity="story"
      names={["Pip and the Extra Cookie"]}
      Game={Game}
    />
  );
}
