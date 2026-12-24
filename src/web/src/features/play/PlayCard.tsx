"use client";

import { storyHints } from "../story/hints";
import { useHintAudio } from "./useHintAudio";
import Speak from "./Speak";
import GameCoach from "../pip/GameCoach";
import type { Child } from "../children/api";
import { type ReactNode, type Ref } from "react";
import MotionPilot from "../pip/lessons/MotionPilot";
import type { usePlaySession } from "./usePlaySession";
import styles from "./play.module.css";
import CorrectCelebration from "./CorrectCelebration";
import { useCelebrationSound } from "./useCelebrationSound";

export type PlayCardProps<Config> = {
  title: string;
  play: ReturnType<typeof usePlaySession<Config>>;
  children: ReactNode;
  child: Child;
  side?: ReactNode;
  held?: boolean;
  controls?: ReactNode;
  hintRef?: Ref<HTMLButtonElement>;
  spokenChoices?: string;
  motionEnabled?: boolean;
  animatedHint?: (button: HTMLButtonElement) => void;
  animatedReplay?: (text: string, button: HTMLButtonElement) => void;
};

export default function PlayCard<Config>(props: PlayCardProps<Config>) {
  const playSound = useCelebrationSound(props.child.soundOn);
  return <>
    {props.motionEnabled === false || props.held !== undefined || props.side !== undefined ? <PlayCardBody {...props} /> : <MotionPilot {...props} />}
    {props.play.celebrating && <CorrectCelebration playerId={props.child.id} calm={props.child.calmMode} playSound={playSound} finish={props.play.finishCelebration} />}
  </>;
}

export function PlayCardBody<Config>({
  title,
  play,
  children,
  side,
  held,
  controls,
  hintRef,
  child,
  spokenChoices,
  animatedHint,
  animatedReplay,
}: PlayCardProps<Config>) {
  const { item } = play;
  const game = play.game.snapshot();
  const storySteps = storyHints(item?.id);
  const hintAudio = useHintAudio();
  // A requested clue is a playback action, just like the Speak button.
  const spokenHint = play.feedback === "think" ? play.message : undefined;
  const playing = item && !play.error && !play.paused && play.stars === null;
  return (
    <section
      className={styles.card}
      data-motion-card={held === undefined ? undefined : held ? "held" : "ready"}
      data-pip-play={playing ? "" : undefined}
      onClickCapture={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("[data-request-hint], [data-teaching-launch]") &&
          (storySteps || !event.target.closest("[data-pip-coach]"))
        )
          hintAudio.prepare();
      }}
    >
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
      <div className={styles.problem} inert={held || play.celebrating}>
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
              {controls ?? (
                <>
                  <button ref={hintRef} data-teaching-launch data-request-hint={animatedHint ? undefined : ""} disabled={play.busy} onClick={(event) => animatedHint ? animatedHint(event.currentTarget) : void play.hint()}>
                    Hint me
                  </button>
                  {!held && !play.celebrating && (
                    <Speak
                      key={item.id}
                      playerId={child.id}
                      autoHint={spokenHint}
                      rating={{
                        activity: game.activity,
                        surface: "game",
                        encounter: `${game.sessionId}/${item.id}`,
                      }}
                      turn={play.turn}
                      hintAudio={hintAudio}
                      onReplayHint={animatedReplay}
                      parts={spokenChoices ? [item.prompt, spokenChoices] : [item.prompt]}
                    />
                  )}
                  <button disabled={play.busy} onClick={() => play.setPaused(true)}>
                    Break
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <p role="status">{play.message || "Opening your level…"}</p>
        )}
      </div>
    </section>
  );
}
