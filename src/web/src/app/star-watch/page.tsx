import { notFound, redirect } from "next/navigation";
import { getSession } from "@/features/auth/session";
import SessionSync from "@/features/auth/SessionSync";
import { getChildren } from "@/features/children/server";
import { collecting, getPlayer } from "@/features/star-watch/server";
import CheckIn from "@/features/star-watch/CheckIn";

export default async function StarWatchPage() {
  if (!collecting) notFound();
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.childMode) redirect("/account/focus");
  const active = (await getChildren())?.children.find(c => c.active);
  const player = active && await getPlayer(active.id);
  if (!player?.available) redirect("/hub");
  return <>
    <SessionSync id={session.id} childMode />
    <CheckIn player={player} />
  </>;
}
