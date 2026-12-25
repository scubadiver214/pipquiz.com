import { useState } from "react";
import GameInstructions from "../play/GameInstructions";
import VoiceSpeedSetting from "../play/VoiceSpeedSetting";
import Icon from "@/components/Icon";
import { Pip } from "../bonus/Pip";
import { ExampleArt, LevelIcon } from "./Art";
import { difficulty, type Tier } from "./engine";
import { type Game, type Options, type Preferences, tierNames, tiers } from "./progress";
import { bonusStars } from "./round";
import styles from "./pips.module.css";

function supportsProducts(tier: Tier) {
  return tier === "brainy" || tier === "master";
}

type HomeProps = {
  playerId?: string;
  game: Game;
  onChange: (options: Options) => void;
  play: () => void;
  learn: () => void;
  discard: () => void;
};

export function Home({ playerId, game, onChange, play, learn, discard }: HomeProps) {
  const { round, options } = game;
  const { tier, operation, timed } = options;
  const multiply = operation === "multiply";
  const [confirm, setConfirm] = useState(false);
  return (
    <div className={styles.landing}>
      <div className={styles.intro}>
        <span className={styles.badge}>
          <Icon name="star" /> Bonus game
        </span>
        <h1>
          Pips Math <span>Puzzle</span>
        </h1>
        <ExampleArt multiply={multiply} />
        <GameInstructions activity={multiply ? "pipsMultiply" : "pipsAdd"} playerId={playerId} />
        <button className={styles.textButton} onClick={learn}>
          How to play <Icon name="arrowRight" size={16} />
        </button>
      </div>
      {round ? (
        <section className={styles.panel}>
          <Pip />
          <h2>{confirm ? "Start over?" : "Welcome back!"}</h2>
          <p>
            {confirm
              ? "This will clear your unfinished round."
              : `${tierNames[tier]} · ${multiply ? "Multiplication" : "Addition"} · ${
                  round.index === round.puzzle.groups.length
                    ? "Pip Finale"
                    : "Group " + (round.index + 1) + " of " + round.puzzle.groups.length
                }`}
          </p>
          <button className={styles.primary} onClick={play}>
            Resume
          </button>
          <button className={styles.textButton} onClick={() => (confirm ? discard() : setConfirm(true))}>
            {confirm ? "Clear unfinished round" : "Choose a new puzzle"}
          </button>
        </section>
      ) : (
        <section className={styles.picker} aria-label="Puzzle options">
          <h2>Choose your level</h2>
          <div className={styles.levels} role="group" aria-label="Difficulty">
            {tiers.map((level) => {
              const op = supportsProducts(level) ? operation : "add";
              const config = difficulty(level, op);
              return (
                <button
                  key={level}
                  aria-pressed={tier === level}
                  onClick={() => onChange({ ...options, tier: level, operation: op })}
                >
                  <LevelIcon tier={level} />
                  <span>
                    <strong>{tierNames[level]}</strong>
                    <small>
                      {op === "multiply" ? "Multiply" : "Add"} to {config.max}
                    </small>
                  </span>
                  {tier === level && (
                    <span className={styles.check} aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className={styles.segment} role="group" aria-label="Operation">
            <button aria-pressed={!multiply} onClick={() => onChange({ ...options, operation: "add" })}>
              <b aria-hidden="true">+</b> Addition
            </button>
            <button
              aria-pressed={multiply}
              onClick={() =>
                onChange({
                  ...options,
                  tier: supportsProducts(tier) ? tier : "brainy",
                  operation: "multiply",
                })
              }
            >
              <b aria-hidden="true">×</b> Multiplication
            </button>
          </div>
          <p className={styles.note}>Multiplication starts at Brainy Pips.</p>
          <label className={styles.toggle}>
            <Icon name="clock" size={20} />
            <span>
              Challenge clock<small>Count up as you play</small>
            </span>
            <input type="checkbox" checked={timed} onChange={() => onChange({ ...options, timed: !timed })} />
          </label>
          <button className={styles.primary} onClick={play}>
            <span aria-hidden="true">▶</span> Play
          </button>
        </section>
      )}
    </div>
  );
}

type SettingsProps = {
  prefs: Preferences;
  player: (Pick<Preferences, "calm" | "sound"> & { id: string }) | null;
  change: (prefs: Preferences) => void;
};

export function Settings({ prefs, player, change }: SettingsProps) {
  const settings = [
    { key: "calm", name: "Calm mode", locked: !!player?.calm },
    { key: "large", name: "Larger numbers", locked: false },
    { key: "sound", name: "Sound effects", locked: player?.sound === false },
  ] as const;
  return (
    <section className={styles.panel}>
      <h1>Puzzle settings</h1>
      {settings.map(({ key, name, locked }) => (
        <label key={key} className={styles.toggle}>
          <span>
            {name}
            {locked && <small>Set by your parent</small>}
          </span>
          <input
            type="checkbox"
            checked={prefs[key]}
            disabled={locked}
            onChange={() => change({ ...prefs, [key]: !prefs[key] })}
          />
        </label>
      ))}
      <p className={styles.note}>These settings apply to this game on this device.</p>
      <VoiceSpeedSetting playerId={player?.id} />
    </section>
  );
}

export function formatTime(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function Progress({ game, clear }: { game: Game; clear: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <section className={styles.panel}>
      <h1>My progress</h1>
      <p>Up to 12 recent rounds on this device. Bonus stars stay here.</p>
      {game.history.length === 0 ? (
        <p>Finish a round to see your results here.</p>
      ) : (
        <ol className={styles.results}>
          {game.history.map((result, i) => {
            const { tier, operation, attempts, hints, elapsedMs } = result;
            const solved = difficulty(tier, operation).groups + 1;
            const stars = bonusStars(solved / attempts);
            return (
              <li key={i}>
                <strong>
                  {tierNames[tier]} · {operation === "add" ? "Addition" : "Multiplication"}
                </strong>
                <span>
                  {stars} {stars === 1 ? "star" : "stars"} · {solved} of {attempts} picks correct · {hints}{" "}
                  {hints === 1 ? "hint" : "hints"}
                  {elapsedMs !== null && " · " + formatTime(elapsedMs)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {confirm ? (
        <>
          <p>Clear your results, current puzzle and settings on this device?</p>
          <div className={styles.row}>
            <button onClick={() => setConfirm(false)}>Cancel</button>
            <button onClick={clear}>Yes, clear</button>
          </div>
        </>
      ) : (
        <button className={styles.textButton} onClick={() => setConfirm(true)}>
          Clear progress
        </button>
      )}
    </section>
  );
}
