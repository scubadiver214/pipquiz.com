"use client";

import Link from "next/link";
import { useRef, useEffect, type ReactNode } from "react";
import PlayCard from "./PlayCard";
import type { GameProps } from "./ActivityPage";
import { usePlaySession } from "./usePlaySession";
import styles from "../focus/focus.module.css";
import ui from "./activities.module.css";

export type BoardProps<T> = {
  config: T;
  busy: boolean;
  send: (value: object) => void;
  hint: boolean;
  turn: number;
};
export function Game<T>({
  child,
  level,
  hasNextLevel,
  bestStars,
  title,
  activity,
  spokenChoices,
  children,
}: GameProps & {
  spokenChoices?: (config: T) => string;
  children: (board: BoardProps<T>) => ReactNode;
}) {
  const play = usePlaySession<T>(activity, level, bestStars);
  const { item, turn, feedback, busy } = play;
  const area = useRef<HTMLDivElement>(null);
  const keyboard = useRef(false);

  useEffect(() => {
    if (busy || !turn || !keyboard.current) return;
    if (document.activeElement === document.body)
      area.current
        ?.querySelector<HTMLElement>("[data-game-board] button:not(:disabled), [data-replay]")
        ?.focus();
  }, [busy, turn]);
  return (
    <div
      className={styles.game}
      ref={area}
      onKeyDownCapture={() => {
        keyboard.current = true;
      }}
      onPointerDownCapture={() => {
        keyboard.current = false;
      }}
      data-activity={activity}
    >
      <nav aria-label={title + " levels"} className={styles.crumb}>
        <Link href={"/play/" + activity} prefetch={false}>
          {title}
        </Link>
        <span>Level {level}</span>
      </nav>
      <PlayCard title={title} play={play} child={child} spokenChoices={item && spokenChoices ? spokenChoices(item.config) : undefined}>
        {item && (
          <div key={item.id + "-" + turn} className={ui.board} data-game-board>
            {children({
              config: item.config,
              busy,
              turn,
              hint: feedback === "think",
              send: (value) => {
                void play.attempt(value);
              },
            })}
          </div>
        )}
      </PlayCard>
      {play.stars !== null && (
        <nav aria-label="After this level" className={styles.next}>
          {hasNextLevel && (
            <Link href={"/play/" + activity + "?level=" + (level + 1)} prefetch={false}>
              Play level {level + 1}
            </Link>
          )}
          <Link href="/hub" prefetch={false}>
            Back to hub
          </Link>
        </nav>
      )}
    </div>
  );
}

export type Options = { choices: { id: string; label: string; count?: number }[] };
export function Choices({
  config,
  send,
  busy,
  draw,
}: BoardProps<Options> & { draw?: (label: string, count: number) => ReactNode }) {
  return (
    <div className={ui.options}>
      {config.choices.map(({ id, label, count }) => (
        <button key={id} disabled={busy} onClick={() => send({ choiceId: id })}>
          {draw?.(label, count ?? 1)}
          {count ? count + " " + label + (count === 1 ? "" : "s") : label}
        </button>
      ))}
    </div>
  );
}
