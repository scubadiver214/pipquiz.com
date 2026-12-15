"use client";
import { useState, useRef, useEffect } from "react";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options, type BoardProps } from "../play/Game";
import ui from "../play/activities.module.css";
type Maze = { cols: number; rows: number; walls: number[]; start: number; goal: number };
const moves = { Up: [0, -1], Right: [1, 0], Down: [0, 1], Left: [-1, 0] };
type Move = keyof typeof moves;
function Lagoon({ config: { cols, rows, walls, start, goal }, busy, send }: BoardProps<Maze>) {
  const [path, setPath] = useState([start]);
  const [notice, setNotice] = useState("");
  const origin = useRef<[number, number] | null>(null);
  const current = path[path.length - 1];
  const x = current % cols,
    y = Math.floor(current / cols);
  function move(direction: Move) {
    if (busy || current === goal) return;
    const [dx, dy] = moves[direction],
      cell = current + dy * cols + dx;
    if (x + dx < 0 || x + dx >= cols || y + dy < 0 || y + dy >= rows || walls.includes(cell)) {
      setNotice("Blocked. Try another way.");
      return;
    }
    const next = [...path, cell];
    setNotice("");
    setPath(next);
    if (cell === goal) send({ path: next });
  }
  useEffect(() => {
    function arrow(e: KeyboardEvent) {
      if (!e.key.startsWith("Arrow") || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      move(e.key.slice(5) as Move);
    }
    window.addEventListener("keydown", arrow);
    return () => window.removeEventListener("keydown", arrow);
  });
  return (
    <>
      <div
        className={ui.maze}
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          origin.current = [e.clientX, e.clientY];
        }}
        onPointerUp={(e) => {
          if (!origin.current) return;
          const dx = e.clientX - origin.current[0],
            dy = e.clientY - origin.current[1];
          origin.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) >= 18)
            move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "Right" : "Left") : dy > 0 ? "Down" : "Up");
        }}
      >
        {Array.from({ length: rows * cols }, (_, i) => (
          <span key={i} data-visited={path.includes(i)} aria-hidden="true">
            {current === i ? "⛵" : walls.includes(i) ? "🪨" : i === goal ? "⭐" : ""}
          </span>
        ))}
      </div>
      <p role="status">
        Row {y + 1}, column {x + 1}. {notice}
      </p>
      <div className={ui.actions} role="group" aria-label="Map">
        {(Object.keys(moves) as Move[]).map((d) => (
          <button key={d} disabled={busy} onClick={() => move(d)}>
            {d}
          </button>
        ))}
      </div>
    </>
  );
}
export default function LogicPlay(props: GameProps) {
  return (
    <Game<Options | Maze> {...props}>
      {(board) =>
        "choices" in board.config ? (
          <Choices {...board} config={board.config} />
        ) : (
          <Lagoon {...board} config={board.config} />
        )
      }
    </Game>
  );
}
