"use client";
import { useRef, useState, type PointerEvent } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { GameProps } from "../play/ActivityPage";
import { Game, type BoardProps } from "../play/Game";
import ui from "../play/activities.module.css";
import { staysOnPath, type Point } from "./trace";
type Trace = { points: Point[]; closed: boolean };
function Canvas({
  config: { points, closed },
  busy,
  hint,
  send,
  retryMessage,
  calm,
}: BoardProps<Trace> & { calm: boolean }) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)", { noSsr: true });
  const [stroke, setStroke] = useState<Point[]>([]);
  const [showRetry, setShowRetry] = useState(true);
  const activeLine = useRef<Point[]>([]);
  const drawing = useRef<number | null>(null);
  const target = "M" + points.join(" L") + (closed ? " Z" : "");
  function point(e: PointerEvent<SVGSVGElement>): Point {
    const svg = e.currentTarget;
    const pos = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return [pos.x, pos.y];
  }
  function finish(line: Point[]) {
    setStroke(line);
    const sample =
      line.length <= 80
        ? line
        : Array.from({ length: 80 }, (_, i) => line[Math.round((i * (line.length - 1)) / 79)]);
    send({ points: staysOnPath(line, points, closed) ? sample : [] });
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
            ArrowLeft: [-3, 0],
            ArrowRight: [3, 0],
            ArrowDown: [0, 3],
            ArrowUp: [0, -3],
          };
          const delta = vector[e.key];
          if (!delta) return;
          e.preventDefault();
          setShowRetry(false);
          const line = stroke.length ? stroke : [points[0]];
          const [x, y] = line[line.length - 1];
          setStroke([...line, [x + delta[0], y + delta[1]]]);
        }}
        onPointerDown={(e) => {
          if (busy || !e.isPrimary) return;
          const [x, y] = point(e);
          if (Math.hypot(x - points[0][0], y - points[0][1]) > 6) return;
          setShowRetry(false);
          drawing.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          activeLine.current = [points[0]];
          setStroke(activeLine.current);
        }}
        onPointerMove={(e) => {
          if (drawing.current === e.pointerId) {
            const p = point(e);
            activeLine.current = [...activeLine.current, p];
            setStroke(activeLine.current);
          }
        }}
        onPointerCancel={() => {
          drawing.current = null;
          setStroke([]);
        }}
        onPointerUp={(e) => {
          if (drawing.current === e.pointerId) {
            drawing.current = null;
            finish([...activeLine.current, point(e)]);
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
          strokeWidth={4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      {showRetry && retryMessage && <p role="status" className={ui.traceFeedback}>{retryMessage}</p>}
      <small>Drag, or draw with arrow keys. Enter finishes. Escape clears.</small>
    </>
  );
}
export default function PencilPlay(props: GameProps) {
  return <Game<Trace> {...props} incorrectMessage={(value) =>
    Array.isArray((value as { points?: unknown }).points) && (value as { points: unknown[] }).points.length === 0
      ? "Your line went outside the purple path. Start at the dot and try to stay inside the path."
      : "Not quite! Start at the dot and follow the whole purple path to the end."
  }>{(board) => <Canvas {...board} calm={props.child.calmMode} />}</Game>;
}
