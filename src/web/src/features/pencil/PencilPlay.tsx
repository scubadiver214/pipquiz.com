"use client";
import { useRef, useState, type PointerEvent } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { GameProps } from "../play/ActivityPage";
import { Game, type BoardProps } from "../play/Game";
import ui from "../play/activities.module.css";
type Point = [number, number];
type Trace = { points: Point[]; closed: boolean };
function Canvas({
  config: { points, closed },
  busy,
  hint,
  send,
  calm,
}: BoardProps<Trace> & { calm: boolean }) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const [stroke, setStroke] = useState<Point[]>([]);
  const drawing = useRef<number | null>(null);
  const target = "M" + points.join(" L") + (closed ? " Z" : "");
  function point(e: PointerEvent<SVGSVGElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = (value: number) => Math.max(0, Math.min(100, Math.round((value * 100) / rect.width)));
    return [scale(e.clientX - rect.left), scale(e.clientY - rect.top)];
  }
  function finish(line: Point[]) {
    setStroke(line);
    const sample =
      line.length <= 80
        ? line
        : Array.from({ length: 80 }, (_, i) => line[Math.round((i * (line.length - 1)) / 79)]);
    send({ points: sample });
  }
  return (
    <>
      <svg
        className={ui.trace}
        viewBox="0 0 100 100"
        tabIndex={0}
        role="application"
        aria-label="Draw over the purple line, starting at the dot. Use the arrow keys to draw and Enter to finish."
        onKeyDown={(e) => {
          if (busy) return;
          if (e.key === "Enter" && stroke.length > 1) {
            e.preventDefault();
            finish(stroke);
            return;
          }
          if (e.key === "Escape") {
            setStroke([]);
            return;
          }
          const vector: Record<string, Point> = {
            ArrowLeft: [-5, 0],
            ArrowRight: [5, 0],
            ArrowDown: [0, 5],
            ArrowUp: [0, -5],
          };
          const delta = vector[e.key];
          if (!delta) return;
          e.preventDefault();
          const line = stroke.length ? stroke : [points[0]];
          const [x, y] = line[line.length - 1];
          setStroke([
            ...line,
            [Math.min(100, Math.max(0, x + delta[0])), Math.min(100, Math.max(0, y + delta[1]))],
          ]);
        }}
        onPointerDown={(e) => {
          if (busy || !e.isPrimary) return;
          drawing.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setStroke([point(e)]);
        }}
        onPointerMove={(e) => {
          if (drawing.current === e.pointerId) {
            const p = point(e);
            setStroke((line) => [...line, p]);
          }
        }}
        onPointerCancel={() => {
          drawing.current = null;
          setStroke([]);
        }}
        onPointerUp={(e) => {
          if (drawing.current === e.pointerId) {
            drawing.current = null;
            finish([...stroke, point(e)]);
          }
        }}
      >
        <path
          d={target}
          stroke="#c9baff"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="12"
        />
        <circle cx={points[0][0]} cy={points[0][1]} r="3" fill="#5741bc" />
        {hint && !calm && !reduced && (
          <circle r="4" fill="#5741bc">
            <animateMotion path={target} dur="2s" repeatCount="1" fill="freeze" />
          </circle>
        )}
        <polyline
          points={stroke.join(" ")}
          fill="none"
          stroke="#f15f25"
          strokeWidth={16}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <small>Drag, or draw with arrow keys. Enter finishes. Escape clears.</small>
    </>
  );
}
export default function PencilPlay(props: GameProps) {
  return <Game<Trace> {...props}>{(board) => <Canvas {...board} calm={props.child.calmMode} />}</Game>;
}
