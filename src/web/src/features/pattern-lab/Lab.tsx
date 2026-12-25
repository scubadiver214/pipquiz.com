"use client";

import GameInstructions from "../play/GameInstructions";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Logo from "@/components/Logo";
import Icon from "@/components/Icon";
import { createGameEvents } from "../pip/gameEvents";
import BonusCoach, { type BonusPlayer, useAnimatedBonusHints } from "../bonus/BonusCoach";
import { Pip } from "../bonus/Pip";
import CorrectCelebration from "../play/CorrectCelebration";
import AutoAdvanceNotice from "../play/AutoAdvanceNotice";
import { useCelebrationSound } from "../play/useCelebrationSound";
import { badgeNames } from "./badges";
import { blank, earned, recordRun, unlocked, type Book, type Preferences, type Save } from "./book";
import { example, freshPuzzle, generate, signature, tiers } from "./engine";
import { apply, clockText, patternCoachClue, setup, start, type Move, type Play, type Run } from "./play";
import Table, { Target } from "./Table";
import styles from "./lab.module.css";

type Props = {
  initial?: Book;
  motionEnabled?: boolean;
  player?: (Preferences & BonusPlayer) | null;
  signedIn?: boolean;
  persist?: (book: Book) => void;
  status?: string;
  retry?: () => void;
};

function Clock({ run, since }: { run: Run; since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(tick);
  }, []);
  return (
    <span role="timer">
      <Icon name="clock" /> {clockText(run.elapsedMs + Math.max(0, now - since))}
    </span>
  );
}

function Results({ wins }: { wins: Book["wins"] }) {
  const badges = earned(wins);
  return (
    <section className={styles.card}>
      <h1>My patterns</h1>
      <p>
        {wins.length} {wins.length === 1 ? "puzzle" : "puzzles"} completed
      </p>
      <ul className={styles.badges}>
        {Object.entries(badgeNames).map(([id, name]) => (
          <li key={id} data-earned={badges.has(id)}>
            {badges.has(id) ? "★ " : "☆ "}
            {name}
          </li>
        ))}
      </ul>
      <table className={styles.bests}>
        <caption>Personal bests</caption>
        <thead>
          <tr>
            <th>Level</th>
            <th>Fewest moves</th>
            <th>Fastest time</th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((name, i) => {
            const level = wins.filter((w) => w.tier === i);
            const moves = Math.min(...level.filter((w) => !w.timed).map((w) => w.moves));
            const time = Math.min(...level.filter((w) => w.timed).map((w) => w.elapsedMs));
            return (
              <tr key={name}>
                <th>{name}</th>
                <td>{isFinite(moves) ? moves : "—"}</td>
                <td>{isFinite(time) ? clockText(time) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export default function Lab({
  initial = blank(),
  player = null,
  signedIn = false,
  persist,
  status,
  retry,
  motionEnabled,
}: Props) {
  const [teaching, setTeaching] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [channel] = useState(() => createGameEvents("pattern"));
  useEffect(() => () => channel.exit(), [channel]);
  const [book, setBook] = useState(initial);
  const { save, wins } = book;
  const [play, setPlay] = useState<Play | null>(() => {
    if (!save.active) return null;
    const current = setup(save.active);
    return current.complete ? null : current;
  });
  const [screen, setScreen] = useState<"home" | "table" | "paused" | "progress" | "settings">(
    play ? "paused" : "home",
  );
  const [tier, setTier] = useState(save.active?.tier ?? 0);
  const [timed, setTimed] = useState(save.active?.timed ?? false);
  const [since, setSince] = useState(0);
  const [replay, setReplay] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const title = useRef<HTMLElement>(null);
  const calm = !!player?.calm || save.calm;
  const sound = player?.sound !== false && save.sound;
  const playSound = useCelebrationSound(sound);
  const animatedHints = useAnimatedBonusHints(player, calm, play?.run.timed ?? false, motionEnabled);
  const active =
    !!save.active && !wins.some((w) => w.tier === save.active?.tier && w.seed === save.active?.seed);
  const demo = play?.run.seed === 0;
  const done = !!play?.complete && !celebrating;
  const [recent, setRecent] = useState(() =>
    [...wins.slice(-8), ...(save.active ? [save.active] : [])].map((w) =>
      signature(generate(w.tier, w.seed)),
    ),
  );

  function update(next: Book) {
    setBook(next);
    persist?.(next);
  }
  function change(patch: Partial<Save>) {
    update({ ...book, save: { ...save, ...patch } });
  }
  function open(next: Play) {
    if (next.run === play?.run && channel.snapshot().phase === "paused") channel.pause(false);
    else channel.start({
      id: String(next.run.seed), prompt: "Match the pattern.",
      hint: patternCoachClue,
    }, { level: next.run.tier + 1, timed: next.run.timed, resumed: !!next.run.moves, hinted: next.run.hints > 0 });
    setPlay(next);
    setDiscard(false);
    setNewBadges([]);
    setSince(performance.now());
    setScreen("table");
  }
  function begin(level = tier) {
    let seed = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 0x7fffffff);
    const previous = new Set(wins.filter((win) => win.tier === level).map((win) => win.seed));
    let puzzle = freshPuzzle(level, seed, recent, player?.ageBand);
    while (previous.has(puzzle.seed)) {
      seed = 1 + (puzzle.seed % 0x7fffffff);
      puzzle = freshPuzzle(level, seed, recent, player?.ageBand);
    }
    setRecent([...recent.slice(-7), signature(puzzle)]);
    const run = start(puzzle, timed);
    setTier(level);
    setReplay(false);
    update(recordRun(book, run, false));
    open(setup(run));
  }
  function tutorial(manual: boolean) {
    setReplay(manual);
    open(setup(start(example)));
  }
  function checkpoint(next: Play) {
    const now = performance.now();
    if (next.run.timed) {
      next = {
        ...next,
        run: { ...next.run, elapsedMs: next.run.elapsedMs + Math.max(0, Math.round(now - since)) },
      };
      setSince(now);
    }
    setPlay(next);
    const saved = recordRun(book, next.run, next.complete);
    if (saved !== book) update(saved);
    if (next.complete) {
      setCelebrating(true);
      const earlier = wins.filter((win) => win.tier === next.run.tier && win.timed === next.run.timed);
      channel.complete(earlier.length > 0 && earlier.every((win) => next.run.timed
        ? next.run.elapsedMs < win.elapsedMs : next.run.moves < win.moves));
      const before = earned(wins);
      setNewBadges([...earned(saved.wins)].filter((b) => !before.has(b)));
    }
  }
  function move(action: Move) {
    if (!play || screen !== "table" || play.complete || celebrating || teaching) return;
    const next = apply(play, action);
    if (next.run === play.run) setPlay(next);
    else {
      if (action.type === "hint") channel.hint(next.message);
      else if (action.type === "drop" && action.slot >= 0) {
        channel.submit();
        channel.answer(!next.message);
      } else channel.progress();
      checkpoint(next);
    }
  }
  function pause() {
    if (screen === "table" && play && !play.complete) {
      channel.pause(true);
      checkpoint(play);
      setScreen("paused");
    }
  }
  function home() {
    pause();
    setScreen("home");
  }
  const autoPause = useEffectEvent(pause);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) autoPause();
    };
    const leave = () => autoPause();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  useEffect(() => {
    const h = title.current?.querySelector("h1");
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [screen, done, demo]);

  return (
    <div className={styles.lab} data-calm={calm}>
      <header className={styles.header}>
        <nav aria-label="Pattern Lab">
          <Link
            href={signedIn ? "/hub" : "/#activities"}
            aria-label={signedIn ? "Back to hub" : "PipQuiz home"}
            prefetch={false}
            onClick={pause}
          >
            <Logo />
          </Link>
          {screen === "home" ? (
            <>
              <button onClick={() => setScreen("progress")}>
                <Icon name="star" /> My patterns
              </button>
              <button onClick={() => setScreen("settings")}>Settings</button>
            </>
          ) : (
            <button onClick={home}>
              <Icon name="home" /> Lab home
            </button>
          )}
        </nav>
      </header>
      <main
        ref={title}
        className={styles.main}
        data-pip-play=""
        data-bonus-board={screen === "table" ? "" : undefined}
      >
        {status && (
          <div className={styles.status} role="status">
            {status} {retry && <button onClick={retry}>Retry</button>}
          </div>
        )}
        {screen === "home" && (
          <div className={styles.landing}>
            <div className={styles.intro}>
              <span className={styles.tag}>Bonus game</span>
              <h1>
                Pip’s <span>Pattern Lab</span>
              </h1>
              <div className={styles.art} aria-hidden="true">
                <Pip size={170} />
                <Target puzzle={generate(1, 52)} />
              </div>
              <GameInstructions activity="pattern" playerId={player?.id} />
              <button className={styles.light} onClick={() => tutorial(true)}>
                How to play <Icon name="arrowRight" />
              </button>
            </div>
            <section className={styles.card}>
              {active && save.active ? (
                <>
                  <h2>Keep building?</h2>
                  <p>
                    {tiers[save.active.tier]} · {save.active.board.filter((p) => p.slot >= 0).length} of{" "}
                    {save.active.board.length} tiles placed
                  </p>
                  <button className={styles.primary} onClick={() => open(setup(save.active!))}>
                    Resume
                  </button>
                  {discard ? (
                    <>
                      <p>Clear this unfinished puzzle?</p>
                      <button
                        onClick={() => {
                          setDiscard(false);
                          change({ active: null });
                        }}
                      >
                        Yes, clear puzzle
                      </button>
                      <button onClick={() => setDiscard(false)}>Cancel</button>
                    </>
                  ) : (
                    <button onClick={() => setDiscard(true)}>Choose another puzzle</button>
                  )}
                </>
              ) : (
                <>
                  <h2>Choose your level</h2>
                  <div className={styles.levels}>
                    {tiers.map((name, i) => (
                      <button
                        key={name}
                        aria-pressed={tier === i}
                        disabled={i > unlocked(wins)}
                        onClick={() => setTier(i)}
                      >
                        <span aria-hidden="true">
                          <Target puzzle={generate(i, [3, 1, 1, 2][i])} />
                        </span>
                        <strong>{name}</strong>
                        <small>
                          {i > unlocked(wins)
                            ? `Finish ${tiers[i - 1]}`
                            : [player ? "3 tiles" : "2–3 tiles", "4 tiles", "5 tiles", "6–8 tiles"][i]}
                        </small>
                      </button>
                    ))}
                  </div>
                  <label className={styles.toggle}>
                    <input type="checkbox" checked={timed} onChange={() => setTimed(!timed)} /> Challenge
                    clock
                  </label>
                  <button
                    className={styles.primary}
                    onClick={() => (save.tutorial || wins.length ? begin() : tutorial(false))}
                  >
                    Play <Icon name="arrowRight" />
                  </button>
                </>
              )}
              <small>
                {player ? "Saved to your player profile." : "Guest progress stays on this device."}
              </small>
            </section>
          </div>
        )}
        {screen === "settings" && (
          <section className={styles.card}>
            <h1>Settings</h1>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={calm}
                disabled={player?.calm}
                onChange={() => change({ calm: !save.calm })}
              />{" "}
              Calm mode {player?.calm && " · set by parent"}
            </label>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={sound}
                disabled={player?.sound === false}
                onChange={() => change({ sound: !save.sound })}
              />{" "}
              Sound effects {player?.sound === false && " · set by parent"}
            </label>
          </section>
        )}
        {screen === "progress" && <Results wins={wins} />}
        {screen === "paused" && play && (
          <section className={styles.card}>
            <Pip />
            <h1>Take a break</h1>
            <p>Your tiles are right where you left them.</p>
            <button className={styles.primary} onClick={() => open(play)}>
              Resume
            </button>
            <button onClick={home}>Exit puzzle</button>
          </section>
        )}
        {screen === "table" &&
          play &&
          (done ? (
            <section className={styles.card}>
              <div className={styles.finished}>
                <Pip size={80} />
                <Target puzzle={play.puzzle} />
              </div>
              <h1>{demo ? "You’ve got it!" : "Pattern complete!"}</h1>
              {demo ? (
                <>
                  <p>You placed the tiles and turned the arrows to match.</p>
                  <button className={styles.primary} onClick={() => (replay ? home() : begin())}>
                    {replay ? "Back to levels" : "Start puzzle"}
                  </button>
                  <button onClick={() => tutorial(replay)}>Replay example</button>
                </>
              ) : (
                <>
                  <p>
                    {play.run.moves} moves · {play.run.hints} {play.run.hints === 1 ? "hint" : "hints"}
                    {play.run.timed && " · " + clockText(play.run.elapsedMs)}
                  </p>
                  {newBadges.length > 0 && (
                    <div className={styles.badges}>
                      {newBadges.map((id) => (
                        <span key={id}>★ {badgeNames[id]}</span>
                      ))}
                    </div>
                  )}
                  {tier < 3 && <AutoAdvanceNotice label={tiers[tier + 1]} advance={() => begin(tier + 1)} />}
                  <button className={styles.primary} onClick={() => begin()}>
                    Another puzzle
                  </button>
                  {tier < 3 && <button onClick={() => begin(tier + 1)}>Try {tiers[tier + 1]}</button>}
                </>
              )}
            </section>
          ) : (
            <section className={styles.game} inert={teaching || celebrating}>
              <div className={styles.top}>
                <h1>{demo ? "Try it with Pip" : tiers[play.puzzle.tier]}</h1>
                {play.run.timed && !play.complete && <Clock run={play.run} since={since} />}
                {demo && <button onClick={() => (replay ? home() : begin())}>Skip</button>}
                <button onClick={pause}>Ⅱ Pause</button>
              </div>
              <Table play={play} move={move} playerId={player?.id} animatedReplay={animatedHints ? (text) => channel.replayHint(text) : undefined} />
            </section>
          ))}
        {player && <BonusCoach motionEnabled={motionEnabled} onMotionChange={setTeaching} channel={channel} player={player} calm={calm} sound={sound}
          playing={screen === "table" && !demo && !play?.complete} home={screen === "home"} pause={pause}
          hint={() => move({ type: "hint" })} />}
      </main>
      {celebrating && <CorrectCelebration playerId={player?.id} calm={calm} playSound={playSound} finish={() => setCelebrating(false)} />}
    </div>
  );
}
