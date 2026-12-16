import { games } from "../star-watch/catalog";

export type Activity = {
  activityId: string;
  title: string;
  bestStars: number;
  levelsCleared: number;
};

// Group the existing skills for browsing. The API alone decides which games
// a player may launch. Never supplement an empty plan with the public list.
const groups: Record<string, string> = {
  focus: "Attention", stopgo: "Attention", memory: "Memory", hands: "Memory",
  shapes: "Math", math: "Math", pencil: "Coordination", logic: "Problem solving",
  story: "Problem solving", kindness: "Social skills",
};

const regular = games.filter(game => game.href.startsWith("/play/"));
export function catalog(activities?: Activity[]) {
  const available: (Activity | Pick<Activity, "activityId" | "title">)[] =
    activities ?? regular.map(({ id, title }) => ({ activityId: id, title }));
  return available.map(activity => {
    const { activityId: id, title } = activity;
    const game = regular.find(item => item.id === id);
    return {
      id, title, category: groups[id] ?? "Other",
      skill: game?.skill, duration: game?.duration, ages: game?.ages,
      href: game?.href ?? "/play/" + encodeURIComponent(id),
      progress: "bestStars" in activity ? activity : undefined,
    };
  });
}

export function filterGames(items: ReturnType<typeof catalog>, category: string, query: string) {
  const term = query.trim().toLowerCase();
  return items.filter(item =>
    (category === "All" || item.category === category) &&
    [item.title, item.skill, item.category, item.id].join(" ").toLowerCase().includes(term));
}
