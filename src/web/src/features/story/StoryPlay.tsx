"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";

function Cookie({ x }: { x: number }) {
  return (
    <g transform={"translate(" + x + " 46)"}>
      <circle r="27" fill="#f3ac59" stroke="#a85324" strokeWidth="3" />
      <path
        d="M-18 -7Q-9 -26 10 -18"
        fill="none"
        stroke="#ffd490"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {[
        [-11, -9],
        [7, -13],
        [-4, 5],
        [15, 2],
        [6, 16],
        [-17, 11],
      ].map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r="3.5" fill="#61392d" />
      ))}
    </g>
  );
}
type Story = Options & { illustration: "together" | "shared" | "stars" };
export default function StoryPlay(props: GameProps) {
  return (
    <Game<Story> {...props}>
      {(board) => {
        const illustration = board.config.illustration;
        return (
          <>
            <svg width="100%" height="106" viewBox="0 0 280 106" aria-hidden="true">
              <rect width="280" height="100" rx="30" fill="#ecf6fc" />
              <path d="M2 66H278Q275 100 250 100H30Q5 100 2 66" fill="#ffe1ad" />
              {[74, 206].map((x) => (
                <ellipse
                  key={x}
                  cx={x}
                  cy="70"
                  rx="57"
                  ry="17"
                  stroke="#9686de"
                  strokeWidth="3"
                  fill="#fff"
                />
              ))}
              {illustration === "stars" ? (
                [74, 206].map((x) => (
                  <path
                    key={x}
                    transform={"translate(" + x + " 44)"}
                    d="M0 -29L9 -10L30 -8L14 7L18 28L0 18L-18 28L-14 7L-30 -8L-9 -10Z"
                    fill="#ffd23f"
                    stroke="#b45e18"
                    strokeWidth="3"
                  />
                ))
              ) : (
                <>
                  <Cookie x={illustration === "shared" ? 74 : 51} />
                  <Cookie x={illustration === "shared" ? 206 : 96} />
                </>
              )}
            </svg>
            <Choices {...board} />
          </>
        );
      }}
    </Game>
  );
}
