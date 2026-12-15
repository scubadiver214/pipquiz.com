import Shape from "../../src/features/star-watch/Shape";
import type { Dispatch } from "react";
import PencilKid, { starter } from "../../src/features/avatar/PencilKid";
import { suggest, type Game } from "../../src/features/star-watch/catalog";
import { status, type Action, type Family } from "./family";
import { profiles, type Id } from "./fixtures";
import styles from "./demo.module.css";

export type Props = { state: Family; dispatch: Dispatch<Action> };

export function Avatar({ id, size = 86 }: { id: Id; size?: number }) {
  const { color, hat } = profiles[id];
  return <PencilKid size={size} look={{ ...starter, color, hat }} />;
}

export function Shapes() {
  return (
    <div className={styles.shapes}>
      <div>
        <Shape name="star" />
        Tap the star
      </div>
      <div>
        <Shape name="moon" />
        Let the moon go by
      </div>
    </div>
  );
}

export function PlayLink({ game, id, dispatch }: { game: Game; id: Id; dispatch: Dispatch<Action> }) {
  return (
    <a className={styles.primary} href={game.href} aria-label={"Play " + game.title}
      onClick={event => {
        event.preventDefault();
        dispatch({ type: "choose", id, game });
      }}>Play</a>
  );
}

export function Suggestions({ state, id, dispatch }: Props & { id: Id }) {
  const { latest, baseline } = status(state, id);
  if (!latest) return null;
  const { game, reason } = suggest(latest.counts, baseline?.counts);
  return (
    <div className={styles.suggestion}>
      <div>
        <span className={styles.kicker}>Games to try</span>
        <h3>{game.title}</h3>
        <p>{reason}</p>
      </div>
      <div className={styles.actions}>
        <PlayLink game={game} id={id} dispatch={dispatch} />
        <button className={styles.link} onClick={() => dispatch({ type: state.screen.page === "child" ? "later" : "play", id })}>
          Browse all games
        </button>
      </div>
    </div>
  );
}
