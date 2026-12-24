import { useEffect, useRef, useState } from "react";
import { useHintAudio } from "../play/useHintAudio";
import Speak from "../play/Speak";
import Icon from "@/components/Icon";
import { Pip } from "../bonus/Pip";
import CorrectCelebration from "../play/CorrectCelebration";
import type { CelebrationSound } from "../play/useCelebrationSound";
import { findValidAnswers, type NumberGroup, type Operation, type Tier } from "./engine";
import { formatTime } from "./Home";
import { tierNames } from "./progress";
import { currentGroup, elapsed, scoreRound, type PlayerMove, type RoundState } from "./round";
import styles from "./pips.module.css";

function proof(group: NumberGroup, operation: Operation) {
  const [
    {
      answer,
      pairs: [[a, b]],
    },
  ] = findValidAnswers(group, operation);
  return {
    a,
    b,
    answer,
    equation: `${a.value} ${operation === "add" ? "+" : "×"} ${b.value} = ${answer.value}`,
  };
}

type TilesProps = {
  group: NumberGroup;
  dots: boolean;
  wrong: string | null;
  highlight: string[];
  solved: string | null;
  choose: (id: string) => void;
};

function Tiles({ group, dots, wrong, highlight, solved, choose }: TilesProps) {
  return (
    <div
      className={styles.tiles}
      data-count={group.length}
      role="group"
      aria-label="Number tiles"
      aria-describedby="tile-prompt"
    >
      <span id="tile-hint" hidden>
        Highlighted tile
      </span>
      {group.map((cell) => {
        const marked = highlight.includes(cell.id);
        const selected = cell.id === solved;
        return (
          <button
            key={cell.id}
            disabled={!!solved}
            onClick={() => choose(cell.id)}
            aria-label={String(cell.value)}
            aria-describedby={marked ? "tile-hint" : undefined}
            data-marked={marked}
            data-correct={selected}
            data-wrong={wrong === cell.id}
          >
            {cell.value}
            {dots && (
              <span className={styles.dots} aria-hidden="true">
                {Array.from({ length: cell.value }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            )}
            {selected && (
              <span className={styles.check} aria-hidden="true">
                ✓
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Tutorial({
  playerId,
  calm,
  playSound,
  operation,
  start,
  resume,
}: {
  playerId?: string;
  calm?: boolean;
  playSound: CelebrationSound;
  operation: Operation;
  start: () => void;
  resume: boolean;
}) {
  const [choice, setChoice] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const sum = operation === "add";
  const group = [2, 3, sum ? 5 : 6, 9].map((value, i) => ({ id: String(i), value }));
  const { a, b, answer, equation } = proof(group, operation);
  const done = choice === answer.id;
  const startButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done && !celebrating) startButton.current?.focus();
  }, [done, celebrating]);
  const prompt = sum ? "Two plus three makes five. Tap 5." : "Two times three makes six. Tap 6.";
  return (
    <section className={styles.panel}>
      <span className={styles.badge}>How to play</span>
      <h1>Try it with Pip</h1>
      <p id="tile-prompt" data-pip-point="problem">{sum ? "Add" : "Multiply"} the two outlined tiles. Tap the answer.</p>
      <div className={styles.equation}>{equation}</div>
      <Tiles
        group={group}
        dots={sum}
        highlight={[a.id, b.id]}
        solved={done ? answer.id : null}
        choose={(id) => {
          setChoice(id);
          if (id === answer.id) setCelebrating(true);
        }}
        wrong={done ? null : choice}
      />
      <p role="status" className={styles.coaching}>
        {done
          ? "You got it! Each answer becomes a tile in the Pip Finale."
          : choice !== null
            ? `Good try! Tap ${answer.value} to finish the equation.`
            : `Choose the tile that shows ${answer.value}.`}
      </p>
      {celebrating && <CorrectCelebration playerId={playerId} calm={calm} playSound={playSound} finish={() => setCelebrating(false)} />}
      {done ? (
        <div className={styles.row}>
          <button onClick={() => setChoice(null)}>Replay example</button>
          <button ref={startButton} className={styles.primary} onClick={start}>
            {resume ? "Resume" : "Start round"}
          </button>
        </div>
      ) : (
        <div className={styles.row}>
          <Speak playerId={playerId} parts={[prompt]} />
          <button onClick={start}>Skip example</button>
        </div>
      )}
    </section>
  );
}

function Clock({ round }: { round: RoundState }) {
  const [now, setNow] = useState(() => round.runningSince ?? 0);
  useEffect(() => {
    if (round.runningSince === null) return;
    const timer = window.setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(timer);
  }, [round.runningSince]);
  return (
    <span role="timer">
      <Icon name="clock" /> {formatTime(elapsed(round, now) ?? 0)}
    </span>
  );
}

function Collection({ round }: { round: RoundState }) {
  const collected = round.index + Number(round.phase === "solved");
  return (
    <div className={styles.collection}>
      <strong>Finale tiles</strong>
      <ol aria-label="Collected answers" data-count={round.puzzle.finale.length}>
        {round.puzzle.finale.map(({ value, id }, i) => (
          <li
            key={id}
            aria-label={`Group ${i + 1}: ${i < collected ? value : "empty"}`}
            data-filled={i < collected}
            aria-current={i === collected ? "step" : undefined}
          >
            {i < collected ? value : "?"}
          </li>
        ))}
      </ol>
    </div>
  );
}

type BoardProps = {
  playerId?: string;
  round: RoundState;
  move: (move: PlayerMove) => void;
  sound: boolean;
  toggleSound?: () => void;
  teaching?: boolean;
  animatedReplay?: () => void;
};

export function Board({ playerId, round, move, sound, toggleSound, teaching, animatedReplay }: BoardProps) {
  const { puzzle, index, phase, hintLevel, wrong } = round;
  const { operation, tier } = puzzle.config;
  const group = currentGroup(round);
  const { a, b, answer, equation } = proof(group, operation);
  const sum = operation === "add";
  const count = puzzle.groups.length;
  const last = index === count;
  const solved = phase !== "playing";
  const label = last ? "Pip Finale" : `Group ${index + 1} of ${count}`;
  const prompt = sum ? "Add two tiles. Tap their sum." : "Multiply two tiles. Tap their product.";
  const choices = group.filter((cell) => cell === b || cell === answer).map((cell) => cell.value);
  const hints = [
    "",
    `Try ${choices.join(" or ")}. Look for a pair that makes one of them.`,
    `Start with ${a.value}. What can you ${sum ? "add to" : "multiply by"} it?`,
    equation,
  ];
  const hintAudio = useHintAudio();
  const spokenHints = [
    [],
    ["Try", choices[0], "or", choices[1], "Look for a pair that makes one of them."],
    ["Start with", a.value, sum ? "What can you add to it?" : "What can you multiply by it?"],
    [a.value, sum ? "plus" : "times", b.value, "equals", answer.value],
  ];
  const marked =
    solved || hintLevel === 3
      ? [a.id, b.id]
      : hintLevel === 1
        ? [b.id, answer.id]
        : hintLevel === 2
          ? [a.id]
          : [];
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (solved && !teaching) next.current?.focus();
  }, [solved, teaching]);
  return (
    <section className={styles.board} data-finale={last} inert={teaching}>
      <div className={styles.boardHead}>
        <div>
          <span>
            {tierNames[tier]} · {sum ? "Addition" : "Multiplication"}
          </span>
          {round.elapsedMs !== null && <Clock round={round} />}
        </div>
        <button onClick={() => move({ type: "pause" })}>
          <span aria-hidden="true">Ⅱ</span> Break
        </button>
      </div>
      <div className={styles.playArea}>
        <div className={styles.challenge}>
          <h1>{label}</h1>
          <p id="tile-prompt" data-pip-point="problem">{prompt}</p>
          <Tiles
            key={index}
            group={group}
            dots={tier === "tiny"}
            wrong={wrong}
            choose={(id) => move({ type: "choose", index, id })}
            highlight={marked}
            solved={solved ? answer.id : null}
          />
          <div className={styles.coaching} role="status" aria-atomic="true">
            {solved ? (
              <strong>That’s it! {equation}</strong>
            ) : (
              <>
                {wrong && <span>Good try! Pick a different tile.</span>}
                {hintLevel > 0 && <strong>{hints[hintLevel]}</strong>}
              </>
            )}
          </div>
          <div className={styles.row}>
            {solved ? (
              <button className={styles.primary} ref={next} onClick={() => move({ type: "next", index })}>
                {index === count - 1 ? "Start finale" : "Next group"} <Icon name="arrowRight" />
              </button>
            ) : (
              <>
                {hintLevel < 3 && (
                  <button data-teaching-launch onClick={() => { if (!animatedReplay) hintAudio.prepare(); move({ type: "hint", index }); }}>
                    {["Hint me", "Another hint", "Show me"][hintLevel]}
                  </button>
                )}
                <Speak
                  playerId={playerId}
                  key={index}
                  autoHint={hints[hintLevel]}
                  rating={{ activity: "pips", surface: "game", encounter: `${puzzle.seed}/${index}`,
                    clue: ["", "Narrow down the tiles", "Start with one tile", "Show the equation"][hintLevel] }}
                  hintAudio={hintAudio}
                  onReplayHint={animatedReplay}
                  hintParts={spokenHints[hintLevel]}
                  parts={[label, prompt, ...group.map(c => c.value), ...spokenHints[hintLevel]]}
                />
                {toggleSound && (
                  <button aria-pressed={sound} onClick={toggleSound}>
                    Sound {sound ? "on" : "off"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <aside className={styles.guide}>
          <Pip size={110} />
          {last ? <strong>Use your collected tiles!</strong> : <Collection round={round} />}
          <p>
            {last
              ? "Find one more answer to finish your round."
              : "Each answer fills a space. Find them all to play the finale!"}
          </p>
        </aside>
      </div>
    </section>
  );
}

export function Results({
  round,
  suggested,
  play,
  home,
}: {
  round: RoundState;
  suggested?: Tier;
  play: () => void;
  home: () => void;
}) {
  const { stars, hints, attempts, correct, accuracy } = scoreRound(round);
  const { equation } = proof(round.puzzle.finale, round.puzzle.config.operation);
  return (
    <section className={styles.panel}>
      <Pip />
      <h1>Round complete!</h1>
      <p>You solved the Pip Finale!</p>
      <div className={styles.equation}>{equation}</div>
      <div className={styles.stars} role="img" aria-label={`${stars} bonus stars`}>
        {"★".repeat(stars)}
      </div>
      <p>
        {correct} of {attempts} picks correct ({Math.round(accuracy * 100)}%) · {hints}{" "}
        {hints === 1 ? "hint" : "hints"}
        {round.elapsedMs !== null && " · " + formatTime(round.elapsedMs)}
      </p>
      {suggested && <p>Try {tierNames[suggested]} next time.</p>}
      <div className={styles.row}>
        <button className={styles.primary} onClick={play}>
          Play another
        </button>
        <button onClick={home}>Puzzle home</button>
      </div>
    </section>
  );
}
