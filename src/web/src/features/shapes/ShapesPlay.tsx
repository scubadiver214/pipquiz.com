"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";
function Shape({ name, shadow }: { name: string; shadow?: boolean }) {
  return (
    <svg
      role="img"
      aria-label={name}
      width="42"
      height="42"
      viewBox="0 0 50 50"
      fill={shadow ? "#6c7181" : "#f8974a"}
      stroke="#33255a"
      strokeWidth="2"
    >
      {name === "circle" ? (
        <circle cx="25" cy="25" r="21" />
      ) : name === "square" ? (
        <rect x="4" y="4" width="42" height="42" />
      ) : (
        <path d="M25 4L47 45H3Z" />
      )}
    </svg>
  );
}
export default function ShapesPlay(props: GameProps) {
  return (
    <Game<Options & { group?: string[]; shadow: boolean }> {...props}>
      {(board) => (
        <>
          <div>
            {board.config.group?.map((shape, i) => (
              <Shape key={i} name={shape} shadow={board.config.shadow} />
            ))}
          </div>
          <Choices
            {...board}
            draw={(label, n) => (
              <span aria-hidden="true">
                {Array.from({ length: n }, (_, i) => (
                  <Shape key={i} name={label} />
                ))}
              </span>
            )}
          />
        </>
      )}
    </Game>
  );
}
