"use client";

import Speak from "./Speak";
import GameCoach from "../pip/GameCoach";
import type { Child } from "../children/api";
import type { ReactNode } from "react";
import type { usePlaySession } from "./usePlaySession";
import styles from "./play.module.css";

type Props<Config> = {
  title: string;
  play: ReturnType<typeof usePlaySession<Config>>;
  children: ReactNode;
  child: Child;
  side?: ReactNode;
};

export default function PlayCard<Config>({ title, play, children, side, child }: Props<Config>) {
  const { item } = play;
  const playing = item && !play.error && !play.paused && play.stars === null;
  return (
    <section className={styles.card} data-pip-play={playing ? "" : undefined}>
      {side ?? (
        <GameCoach
          child={child}
          channel={play.game}
          busy={play.busy || !!play.error}
          mood={play.feedback}
          hint={play.hint}
          pause={() => play.setPaused(true)}
        />
      )}
      <div className={styles.problem}>
        {play.error ? (
          <>
            <h1>{title}</h1>
            <p role="alert">{play.error}</p>
            <div className={styles.controls}>
              <button disabled={play.busy} onClick={play.retry}>
                Try again
              </button>
              <a href="/hub?choose=1">Choose a player</a>
            </div>
          </>
        ) : play.paused ? (
          <>
            <h1>Take a breath.</h1>
            <p>Press Ready when you want to play.</p>
            <button onClick={() => play.setPaused(false)}>Ready</button>
          </>
        ) : play.stars !== null ? (
          <>
            <h1>Level complete!</h1>
            <div className={styles.stars} aria-hidden="true">
              {"★".repeat(play.stars)}
            </div>
            <p>
              You earned {play.stars} {play.stars === 1 ? "star" : "stars"}.
            </p>
            <button data-replay onClick={play.restart}>
              Play again
            </button>
          </>
        ) : item ? (
          <>
            <h1>
              <span data-pip-point="problem">{item.prompt}</span>
            </h1>
            {children}
            <p role="status" className={styles.coaching}>
              {play.message}
            </p>
            <div className={styles.controls}>
              <button disabled={play.busy} onClick={play.hint}>
                Hint
              </button>
              <Speak key={item.id} playerId={child.id} parts={[item.prompt]} />
              <button disabled={play.busy} onClick={() => play.setPaused(true)}>
                Break
              </button>
            </div>
          </>
        ) : (
          <p role="status">{play.message || "Opening your level…"}</p>
        )}
      </div>
    </section>
  );
}
