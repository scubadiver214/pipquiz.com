import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Speak from "../play/Speak";
import { useHintAudio } from "../play/useHintAudio";
import { helpfulMove, matches, rotate, type Board, type Puzzle } from "./engine";
import { instructions, type Move, type Play } from "./play";
import { describe, Tile } from "./Tile";
import styles from "./lab.module.css";

const icons = {
  clockwise: "M20 10a8 8 0 1 0-1 7 M20 4v6h-6",
  undo: "M10 4 4 10l6 6M4 10h10q7 0 7 6t-6 6",
  bulb: "M9 18h6m-5 3h4M9 15c0-3-4-3-4-7a7 7 0 0 1 14 0c0 4-4 4-4 7z",
  tray: "M3 13v7h18v-7M12 3v12M7 10l5 5 5-5",
};
export function ToolIcon({ name, reverse }: { name: keyof typeof icons; reverse?: boolean }) {
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        transform={reverse ? "translate(24 0) scale(-1 1)" : undefined}
        d={icons[name]}
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function position(puzzle: Puzzle, slot: number) {
  const offset = puzzle.slots[slot];
  return { gridColumn: (offset % puzzle.columns) + 1, gridRow: Math.floor(offset / puzzle.columns) + 1 };
}

export function Target({ puzzle, highlight = -1 }: { puzzle: Puzzle; highlight?: number }) {
  return (
    <div className={styles.grid} data-columns={puzzle.columns} role="group" aria-label="Target picture">
      {puzzle.target.map((pattern, i) => (
        <div
          key={i}
          style={position(puzzle, i)}
          className={styles.sample}
          data-hint={i === highlight}
          role="img"
          aria-label={`Target ${i + 1}, ${describe(pattern)}`}
        >
          <Tile pattern={pattern} />
          {puzzle.tier === 0 && <span className={styles.number}>{i + 1}</span>}
        </div>
      ))}
    </div>
  );
}

type Drag = { pointer: number; tile: number; x: number; y: number; size: number };
function useTileDrag(move: (action: Move) => void) {
  const hand = useRef<Drag | null>(null);
  const movedRef = useRef(false);
  const [ghost, setGhost] = useState<Drag | null>(null);
  function cancel() {
    if (hand.current) movedRef.current = true;
    hand.current = null;
    setGhost(null);
  }
  function start(event: PointerEvent<HTMLButtonElement>, tile: number) {
    if (tile < 0 || !event.isPrimary || event.button !== 0) return;
    movedRef.current = false;
    hand.current = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      tile,
      size: event.currentTarget.getBoundingClientRect().width,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function drag(event: PointerEvent) {
    const held = hand.current;
    if (!held || held.pointer !== event.pointerId) return;
    if (!movedRef.current && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 7) return;
    movedRef.current = true;
    setGhost({ ...held, x: event.clientX, y: event.clientY });
  }
  function release(event: PointerEvent) {
    const held = hand.current;
    if (!held || held.pointer !== event.pointerId) return;
    const dragged = movedRef.current;
    hand.current = null;
    setGhost(null);
    if (!dragged) return;
    const dest = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-spot]");
    if (dest) move({ type: "drop", tile: held.tile, slot: Number(dest.dataset.spot) });
    else move({ type: "cancel" });
  }
  return { start, drag, release, cancel, ghost, movedRef };
}

function tileName(puzzle: Puzzle, board: Board, id: number) {
  return `Tile ${id + 1}, ${describe(rotate(puzzle.tiles[id], board[id].turns))}`;
}

export default function Table({ play, move, playerId, animatedReplay }: { playerId?: string; play: Play; move: (action: Move) => void; animatedReplay?: (text: string) => void }) {
  const hintAudio = useHintAudio();
  const { puzzle, run, selected, level, history } = play;
  const { board } = run;
  const hint = level ? helpfulMove(puzzle, board) : null;
  const { start, drag, release, cancel, ghost, movedRef } = useTileDrag(move);
  const surface = useRef<HTMLDivElement>(null);
  const held = selected >= 0;
  const guide = puzzle.tier < 2;
  const demo = !run.seed;
  function keys(event: KeyboardEvent) {
    const key = event.key.toLowerCase();
    if (key === "escape") {
      cancel();
      move({ type: "cancel" });
    } else if (/^[1-8]$/.test(key) && Number(key) <= board.length) {
      if (held) move({ type: "drop", tile: selected, slot: Number(key) - 1 });
      else move({ type: "select", tile: Number(key) - 1 });
    } else if ((key === "delete" || key === "backspace") && held)
      move({ type: "drop", tile: selected, slot: -1 });
    else if (key === "r" && !event.ctrlKey && !event.metaKey && !event.altKey)
      move({ type: "turn", direction: event.shiftKey ? -1 : 1 });
    else if ((event.ctrlKey || event.metaKey) && key === "z") move({ type: "undo" });
    else return;
    event.preventDefault();
  }
  // A keyboard drop removes the original tray button. Restore focus to the moved piece.
  useEffect(() => {
    const root = surface.current;
    if (!root || document.activeElement !== document.body || selected < 0) return;
    root.querySelector<HTMLButtonElement>(`[data-piece="${selected}"]`)?.focus({ preventScroll: true });
  }, [board, selected]);

  function draw(id: number) {
    return (
      <>
        <span
          className={styles.face}
          data-motion={play.motion?.tile === id ? play.motion.kind : undefined}
          key={id + "-" + board[id].turns + "-" + board[id].slot}
        >
          <Tile pattern={puzzle.tiles[id]} turns={board[id].turns} />
        </span>
        <span className={styles.number}>{id + 1}</span>
      </>
    );
  }
  function piece(id: number) {
    return {
      "data-piece": id,
      "data-picked": id >= 0 && selected === id,
      "data-hint": level === 2 && hint?.tile === id,
      "data-held": ghost?.tile === id,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => start(e, id),
    };
  }
  return (
    <div
      className={styles.table}
      ref={surface}
      onKeyDown={keys}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={cancel}
      onPointerDownCapture={() => {
        movedRef.current = false;
      }}
      onClickCapture={(event) => {
        if (movedRef.current && event.detail > 0) {
          event.stopPropagation();
          movedRef.current = false;
        }
      }}
    >
      <div className={styles.prompt} role="status" data-pip-point="problem">
        {instructions(play)}
      </div>
      <div className={styles.surfaces} data-columns={puzzle.columns}>
        <section className={styles.target}>
          <h2>Target</h2>
          <Target puzzle={puzzle} highlight={hint?.slot} />
        </section>
        <section className={styles.workspace}>
          <h2>Your board</h2>
          <div className={styles.grid} data-columns={puzzle.columns} role="group" aria-label="Workspace">
            {puzzle.slots.map((_, i) => {
              const id = board.findIndex((p) => p.slot === i);
              const match = guide && matches(puzzle, board, i);
              return (
                <button
                  key={i}
                  {...piece(id)}
                  style={position(puzzle, i)}
                  className={styles.block}
                  data-spot={i}
                  data-empty={id < 0}
                  data-match={match}
                  data-help={hint?.slot === i}
                  aria-label={`Spot ${i + 1}, ${id < 0 ? "empty" : tileName(puzzle, board, id)}${match ? ", matches" : ""}`}
                  aria-pressed={id >= 0 && selected === id}
                  onClick={() => {
                    if (held && id !== selected) move({ type: "drop", tile: selected, slot: i });
                    else if (id >= 0) move({ type: "select", tile: id });
                  }}
                >
                  {id >= 0 ? draw(id) : i + 1}
                  {match && (
                    <span className={styles.tick} aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <section className={styles.rack} data-spot="-1" aria-label="Tile tray">
        <h2>Tile tray</h2>
        <div className={styles.tray} data-size={board.length}>
          {board.map((pose, id) =>
            pose.slot === -1 ? (
              <button
                key={id}
                {...piece(id)}
                className={styles.block}
                onClick={() => move({ type: "select", tile: id })}
                aria-label={tileName(puzzle, board, id)}
                aria-pressed={id === selected}
              >
                {draw(id)}
              </button>
            ) : (
              <div key={id} className={styles.vacant} aria-hidden="true">
                {id + 1}
              </div>
            ),
          )}
        </div>
      </section>
      <div className={styles.tools}>
        <button disabled={!held} title="Shift + R" onClick={() => move({ type: "turn", direction: -1 })}>
          <ToolIcon name="clockwise" reverse />
          Turn left
        </button>
        <button disabled={!held} title="R" onClick={() => move({ type: "turn", direction: 1 })}>
          <ToolIcon name="clockwise" />
          Turn right
        </button>
        <button
          disabled={!held || board[selected].slot < 0}
          onClick={() => move({ type: "drop", tile: selected, slot: -1 })}
        >
          <ToolIcon name="tray" />
          Return
        </button>
        <button disabled={!history.length} onClick={() => move({ type: "undo" })}>
          <ToolIcon name="undo" />
          Undo
        </button>
        <button disabled={run.moves === 0} onClick={() => move({ type: "reset" })}>
          Reset
        </button>
        {!demo && (
          <button data-teaching-launch className={styles.hint} onClick={() => { if (!animatedReplay) hintAudio.prepare(); move({ type: "hint" }); }}>
            <ToolIcon name="bulb" />
            {["Hint me", "Find tile", "Show me"][level]}
          </button>
        )}
        {play.showingHint && (
          <Speak hintOnly rating={{ activity: "pattern", surface: "game", encounter: `${run.seed}/${run.hints}` }} playerId={playerId} parts={[play.message]} autoHint={play.message}
            turn={run.hints} hintAudio={hintAudio} onReplayHint={animatedReplay} />
        )}
      </div>
      <details className={styles.help}>
        <summary>How to move tiles</summary>
        <p>
          Drag a tile, or tap a tile and then a spot. Drop on a filled spot to swap. A tile pushed out by a
          tray tile goes back to the tray.
        </p>
        <p>
          Tab to a tile or spot and press Enter or Space. You can also press a tile number, then a spot
          number. R turns right, Shift + R turns left, Delete returns a tile and Escape lets go.
        </p>
      </details>
      {ghost && (
        <div
          aria-hidden="true"
          className={styles.ghost}
          style={{ left: ghost.x, top: ghost.y, width: ghost.size, height: ghost.size }}
        >
          {draw(ghost.tile)}
        </div>
      )}
    </div>
  );
}
