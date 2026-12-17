"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";
import styles from "./shapes.module.css";
const sides: Record<string, number> = { triangle: 3, square: 4, pentagon: 5, hexagon: 6, octagon: 8 };
function Shape({ name, shadow, rotation = 0 }: { name: string; shadow?: boolean; rotation?: number }) {
  const count = sides[name];
  const points = Array.from({ length: count }, (_, i) => {
    const angle = (2 * i * Math.PI) / count + (count === 4 ? Math.PI / 4 : 0);
    return [25 + 23 * Math.sin(angle), 25 - 23 * Math.cos(angle)].join(",");
  });
  return (
    <svg
      role="img"
      aria-label={name}
      className={styles.shape}
      viewBox="-2 -2 54 54"
      fill={shadow ? "#5434ab" : "#ff9b34"}
      stroke="#29184f"
      strokeWidth="3"
      strokeLinejoin="round"
    >
      {name === "circle" ? (
        <circle cx="25" cy="25" r="21" />
      ) : (
        <polygon points={points.join(" ")} transform={`rotate(${rotation} 25 25)`} />
      )}
    </svg>
  );
}
export default function ShapesPlay(props: GameProps) {
  return (
    <Game<Options & { group?: string[]; shadow: boolean; rotation?: number }>
      {...props}
      spokenChoices={({ choices }) => "Your choices are " + choices.map(choice => choice.label).join(", ") + "."}
    >
      {(board) => (
        <>
          <div className={styles.display}>
            {board.config.group?.map((shape, i) => (
              <Shape key={i} name={shape} shadow={board.config.shadow} rotation={board.config.rotation} />
            ))}
          </div>
          <Choices
            {...board}
            draw={(label, n) => (label === "circle" || label in sides) && (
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
