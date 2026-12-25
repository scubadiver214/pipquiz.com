"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import FooterLinks from "@/components/FooterLinks";
import Icon from "@/components/Icon";
import Logo from "@/components/Logo";
import { createGameEvents } from "../pip/gameEvents";
import BonusCoach, { type BonusPlayer, useAnimatedBonusHints } from "../bonus/BonusCoach";
import { Pip } from "../bonus/Pip";
import CorrectCelebration from "../play/CorrectCelebration";
import { useCelebrationSound } from "../play/useCelebrationSound";
import { Board, Results, Tutorial } from "./Board";
import { Home, Progress, Settings } from "./Home";
import { difficulty, generatePuzzle } from "./engine";
import {
  deserialize,
  newGame,
  serialize,
  suggestion,
  tiers,
  updateRound,
  type Game,
  type Preferences,
} from "./progress";
import { applyMove, startRound, type PlayerMove } from "./round";
import { groupQuestion } from "./coaching";
import styles from "./pips.module.css";

type Props = {
  storageKey: string;
  motionEnabled?: boolean;
  signedIn: boolean;
  player: (Pick<Preferences, "calm" | "sound"> & BonusPlayer) | null;
};
type Screen = "home" | "tutorial" | "play" | "settings" | "progress";

const storageWarning = "Saving is unavailable. You can still play until you leave this page.";
function load(key: string, tier: Game["options"]["tier"]) {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return { game: newGame(tier), message: storageWarning };
  }
  try {
    return { game: raw ? deserialize(raw) : newGame(tier), message: "" };
  } catch {
    return { game: newGame(tier), message: "This save couldn’t be opened. You can start a new puzzle." };
  }
}

const subscribe = () => () => {};
export default function PipsGame(props: Props) {
  // Keep the server and first browser render identical until the device save can be read.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return ready ? (
    <Session {...props} />
  ) : (
    <main className={styles.loading} role="status">
      Opening your puzzle…
    </main>
  );
}

function Session({ storageKey, player, signedIn, motionEnabled }: Props) {
  const tier = player?.ageBand === "scout" ? "brainy" : player ? "little" : "tiny";
  const [{ game, message }, setSession] = useState(() => load(storageKey, tier));
  const [screen, setScreen] = useState<Screen>(game.round ? "play" : "home");
  const [teaching, setTeaching] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [channel] = useState(() => createGameEvents("pips"));
  useEffect(() => () => channel.exit(), [channel]);
  const main = useRef<HTMLElement>(null);
  const { round, options, preferences } = game;
  const prefs = {
    ...preferences,
    sound: preferences.sound && player?.sound !== false,
    calm: preferences.calm || !!player?.calm,
  };

  const playSound = useCelebrationSound(prefs.sound);
  const animatedHints = useAnimatedBonusHints(player, prefs.calm, options.timed, motionEnabled);

  function save(next: Game) {
    try {
      localStorage.setItem(storageKey, serialize(next, performance.now()));
      setSession({ game: next, message: "" });
    } catch {
      setSession({ game: next, message: storageWarning });
    }
  }

  function move(action: PlayerMove) {
    if (!round || celebrating || (teaching && action.type === "choose")) return;
    const next = applyMove(round, action, performance.now());
    if (next === round) return;
    if (action.type === "choose" && next.phase !== "playing") {
      setCelebrating(true);
    }
    if (action.type === "choose") {
      channel.submit();
      channel.answer(next.phase !== "playing");
      if (next.phase === "completed") {
        const previous = game.history.filter((row) => row.tier === options.tier && row.operation === options.operation);
        channel.complete(previous.length > 0 && previous.every((row) => next.attempts < row.attempts));
      }
    } else if (action.type === "hint") channel.hint();
    else if (action.type === "next") channel.present(groupQuestion(next));
    else if (channel.snapshot().question) channel.pause(action.type === "pause");
    else channel.start(groupQuestion(next), {
      level: tiers.indexOf(options.tier) + 1, timed: options.timed, resumed: true, hinted: next.hintLevel > 0,
    });
    save(updateRound(game, next));
  }

  function start() {
    if (round && round.phase !== "completed") {
      move({ type: "resume" });
    } else {
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      const puzzle = generatePuzzle(difficulty(options.tier, options.operation), seed);
      const round = startRound(puzzle, options.timed, performance.now());
      channel.start(groupQuestion(round), { level: tiers.indexOf(options.tier) + 1, timed: options.timed });
      save({ ...game, round });
    }
    setScreen("play");
  }

  function home() {
    if (round?.phase === "completed") save({ ...game, round: null });
    else move({ type: "pause" });
    setScreen("home");
  }

  function clear() {
    let message = "";
    try {
      localStorage.removeItem(storageKey);
    } catch {
      message = "This device didn’t allow us to clear the saved puzzle.";
    }
    setSession({ game: newGame(tier), message });
    setScreen("home");
  }

  const pause = useEffectEvent(() => move({ type: "pause" }));
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) pause();
    };
    const leaving = () => pause();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", leaving);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", leaving);
    };
  }, []);

  const complete = round?.phase === "completed" && !celebrating;
  useEffect(() => {
    const heading = main.current?.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [screen, round?.index, round?.paused, complete]);

  return (
    <div
      className={styles.game}
      data-calm={prefs.calm}
      data-large={prefs.large}
      onKeyDown={(e) => {
        if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
      }}
    >
      <header className={styles.header}>
        <nav aria-label="Bonus game">
          <Link
            className={styles.logo}
            href={signedIn ? "/hub" : "/"}
            prefetch={false}
            aria-label={signedIn ? "Back to hub" : "PipQuiz home"}
            onClick={() => move({ type: "pause" })}
          >
            <Logo />
          </Link>
          {screen === "home" ? (
            <>
              <button onClick={() => setScreen("progress")}>
                <Icon name="star" /> My progress
              </button>
              <button onClick={() => setScreen("settings")} aria-label="Puzzle settings">
                <svg
                  aria-hidden="true"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M3 6h3m5 0h10M3 12h10m5 0h3M3 18h4m5 0h9" />
                  <circle cx="8.5" cy="6" r="2.5" />
                  <circle cx="15.5" cy="12" r="2.5" />
                  <circle cx="9.5" cy="18" r="2.5" />
                </svg>
              </button>
            </>
          ) : (
            !complete && (
              <button onClick={home}>
                <Icon name="home" /> Puzzle home
              </button>
            )
          )}
        </nav>
      </header>
      <main
        ref={main}
        className={styles.main}
        data-pip-play=""
        data-bonus-board={screen === "play" || screen === "tutorial" ? "" : undefined}
      >
        {message && (
          <p role="alert" className={styles.notice}>
            {message}
          </p>
        )}
        {screen === "home" && (
          <Home
            playerId={player?.id}
            game={game}
            onChange={(options) => save({ ...game, options })}
            learn={() => setScreen("tutorial")}
            play={() => (round || game.history.length ? start() : setScreen("tutorial"))}
            discard={() => save({ ...game, round: null })}
          />
        )}
        {screen === "settings" && (
          <Settings player={player} prefs={prefs} change={(preferences) => save({ ...game, preferences })} />
        )}
        {screen === "progress" && <Progress game={game} clear={clear} />}
        {screen === "tutorial" && <Tutorial playerId={player?.id} calm={prefs.calm} playSound={playSound} operation={options.operation} resume={!!round} start={start} />}
        {screen === "play" &&
          round &&
          (complete ? (
            <Results round={round} suggested={suggestion(game.history)} play={start} home={home} />
          ) : round.paused ? (
            <section className={styles.panel}>
              <Pip />
              <h1>Take a breath.</h1>
              <p>Your puzzle is paused.</p>
              <button className={styles.primary} onClick={() => move({ type: "resume" })}>
                Resume
              </button>
            </section>
          ) : (
            <Board
              teaching={teaching || celebrating}
              animatedReplay={animatedHints ? () => channel.replayHint() : undefined}
              playerId={player?.id}
              round={round}
              move={move}
              sound={prefs.sound}
              toggleSound={
                player?.sound === false
                  ? undefined
                  : () => save({ ...game, preferences: { ...preferences, sound: !prefs.sound } })
              }
            />
          ))}
        {player && <BonusCoach motionEnabled={motionEnabled} onMotionChange={setTeaching} channel={channel} player={player} calm={prefs.calm} sound={prefs.sound}
          playing={screen === "play" && !!round && !round.paused && round.phase === "playing" && !celebrating} home={screen === "home"}
          pause={() => move({ type: "pause" })}
          hint={() => { if (round) move({ type: "hint", index: round.index }); }} />}
      </main>
      {celebrating && <CorrectCelebration playerId={player?.id} calm={prefs.calm} playSound={playSound} finish={() => setCelebrating(false)} />}
      {screen === "home" && (
        <footer className={styles.footer}>
          <Link href={signedIn ? "/hub" : "/#activities"} prefetch={false}>
            ← {signedIn ? "Back to hub" : "All activities"}
          </Link>
          <span>Bonus progress stays on this device.</span>
          <FooterLinks />
        </footer>
      )}
    </div>
  );
}
