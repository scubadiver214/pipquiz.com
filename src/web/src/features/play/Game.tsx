"use client";

import Link from "next/link";
import { useRef, useEffect, useState, type ReactNode } from "react";
import PlayCard from "./PlayCard";
import AfterLevel from "./AfterLevel";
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
  retryId?: string;
  retryMessage?: string;
};
export function Game<T>({
  child,
  level,
  hasNextLevel,
  bestStars,
  title,
  activity,
  spokenChoices,
  motionPilot,
  incorrectMessage,
  children,
}: GameProps & {
  spokenChoices?: (config: T) => string;
  incorrectMessage?: (value: object) => string;
  children: (board: BoardProps<T>) => ReactNode;
}) {
  const play = usePlaySession<T>(activity, level, bestStars);
  const { item, turn, feedback, busy } = play;
  const pilot = motionPilot !== false && !child.calmMode && item?.renderer === "choose-one";
  const [choice, setChoice] = useState<string>();
  const [retryMessage, setRetryMessage] = useState("");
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
      <PlayCard
        motionEnabled={motionPilot}
        title={title}
        play={play}
        child={child}
        spokenChoices={item && spokenChoices ? spokenChoices(item.config) : undefined}
      >
        {item && (
          <div key={pilot ? item.id : item.id + "-" + turn} className={ui.board} data-game-board>
            {children({
              config: item.config,
              busy,
              turn,
              retryId: pilot && feedback === "oops" ? choice : undefined,
              retryMessage: feedback === "oops" ? retryMessage : undefined,
              hint: feedback === "think",
              send: (value) => {
                if (incorrectMessage) setRetryMessage(incorrectMessage(value));
                if (pilot && "choiceId" in value && typeof value.choiceId === "string")
                  setChoice(value.choiceId);
                void play.attempt(value);
              },
            })}
          </div>
        )}
      </PlayCard>
      {play.stars !== null && <AfterLevel activity={activity} level={level} hasNextLevel={hasNextLevel} />}
    </div>
  );
}

export type Options = { choices: { id: string; label: string; count?: number }[] };
export function Choices({
  config,
  send,
  busy,
  draw,
  retryId,
}: BoardProps<Options> & { draw?: (label: string, count: number) => ReactNode }) {
  return (
    <div className={ui.options}>
      {config.choices.map(({ id, label, count }) => (
        <button
          key={id}
          data-choice-id={id}
          data-retry={retryId === id || undefined}
          disabled={busy}
          onClick={() => send({ choiceId: id })}
        >
          {retryId === id && <span aria-hidden="true">↻</span>}
          {draw?.(label, count ?? 1)}
          {count ? count + " " + label + (count === 1 ? "" : "s") : label}
        </button>
      ))}
    </div>
  );
}
