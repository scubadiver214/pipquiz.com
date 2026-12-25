import GameInstructions from "./GameInstructions";
import PageIntro from "@/components/nori/PageIntro";
import GameArt from "../catalog/GameArt";
import Icon from "../../components/Icon";
import { PipDock } from "../pip/PipProvider";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionCookieHeader } from "@/features/auth/session";
import { getChildren, type Child } from "@/features/children/server";
import type { ComponentType } from "react";
import styles from "@/features/focus/focus.module.css";

type Level = { level: number; unlocked: boolean; bestStars: number };

function levelStatus(level: Level) {
  if (!level.unlocked) return `Finish level ${level.level - 1} to open`;
  if (level.bestStars === 0) return "Ready to play";
  return `Best score · ${level.bestStars} of 3 stars`;
}

export type LevelQuery = { searchParams: Promise<{ level?: string | string[] }> };

export type GameProps = {
  motionPilot?: boolean;
  level: number;
  hasNextLevel: boolean;
  bestStars: number;
  child: Child;
  activity: string;
  title: string;
};

export default async function ActivityPage({
  searchParams,
  activity,
  names,
  Game,
}: LevelQuery & {
  activity: string;
  names: string[];
  Game: ComponentType<GameProps>;
}) {
  const cookie = await getSessionCookieHeader();
  if (!cookie) redirect("/login");
  const res = await fetch(new URL("/api/play/activities/" + activity, process.env.API_URL), {
    headers: { cookie },
    cache: "no-store",
  });
  if (res.status === 401) redirect("/login");
  if (res.status === 409) redirect("/hub?choose=1");
  if (!res.ok) throw new Error(`Could not load activity levels (${res.status}).`);
  const { levels, title, startingLevel = 1 }: { title: string; levels: Level[]; startingLevel?: number } = await res.json();
  const { level } = await searchParams;
  const player = (await getChildren())?.children.find(c => c.active);
  if (!player) redirect("/hub?choose=1");
  if (level !== undefined) {
    const selected = levels.find((l) => String(l.level) === level && l.unlocked);
    if (!selected)
      return (
        <section className={styles.levels}>
          <h1>{title}</h1>
          <p>Finish the last level first.</p>
          <Link href={"/play/" + activity} className={styles.link}>
            Choose a level
          </Link>
        </section>
      );
    return (
      <Game
        motionPilot={process.env.PIPQUIZ_MOTION_LESSON !== "0"}
        activity={activity}
        title={title}
        child={player}
        key={`${player.id}-${selected.level}`}
        level={selected.level}
        bestStars={selected.bestStars}
        hasNextLevel={levels.some((l) => l.level === selected.level + 1)}
      />
    );
  }

  const cleared = levels.filter(l => l.bestStars > 0).length;
  const orderedLevels = !cleared && startingLevel > 1
    ? [...levels.filter(l => l.level === startingLevel), ...levels.filter(l => l.level !== startingLevel)]
    : levels;
  return (
    <section className={styles.levels}>
      <PageIntro
        title={title}
        art={<GameArt id={activity} />}
        caption={cleared ? `${cleared} of ${levels.length} levels cleared. Choose a level.` : "Choose a level."}
      />
      <GameInstructions activity={activity} playerId={player.id} />
      <PipDock />
      <ol>
        {orderedLevels.map((l) => {
          const card = (
            <>
              <span className={styles.number} aria-hidden="true">
                {l.level}
              </span>
              <span>
                <strong>
                  <span className={styles.srOnly}>Level {l.level}. </span>
                  {names[l.level - 1]}
                </strong>
                <small>{!cleared && l.level === startingLevel ? "Start here" : levelStatus(l)}</small>
              </span>
              {l.unlocked && (
                <span aria-hidden="true" className={styles.cue}>
                  {l.bestStars ? "★".repeat(l.bestStars) : <Icon name="arrowRight" />}
                </span>
              )}
            </>
          );
          return (
            <li key={l.level}>
              {l.unlocked ? (
                <Link
                  href={`/play/${activity}?level=${l.level}`}
                  prefetch={false}
                  data-pip-point="level"
                  className={styles.levelCard}
                >
                  {card}
                </Link>
              ) : (
                <div className={styles.locked}>{card}</div>
              )}
            </li>
          );
        })}
      </ol>
      <Link href="/hub" className={styles.link}>
        Back to hub
      </Link>
    </section>
  );
}
