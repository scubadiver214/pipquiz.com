import Link from "next/link";
import { games } from "../star-watch/catalog";

export default function ContinueGame({ game }: {
  game: { sessionId: string; activityId: string; level: number; problem: number };
}) {
  const title = games.find(item => item.id === game.activityId)?.title ?? game.activityId;
  return <Link className="n-action" prefetch={false}
    href={"/play/" + encodeURIComponent(game.activityId) + "?level=" + game.level + "&resume=" + game.sessionId}>
    Continue where I left off · {title} · Level {game.level}, problem {game.problem}
  </Link>;
}
