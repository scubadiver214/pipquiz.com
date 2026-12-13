"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";
import ui from "../play/activities.module.css";
export default function MathPlay(props: GameProps) {
  return (
    <Game<Options & { count: number; change: number }> {...props}>
      {(board) => {
        const { count, change } = board.config;
        return (
          <>
            <div className={ui.coins} aria-hidden="true">
              {Array.from({ length: count }, (_, i) => (
                <i key={i} data-crossed={change < 0 && i >= count + change} />
              ))}
              {change > 0 && (
                <>
                  <b>+</b>
                  {Array.from({ length: change }, (_, i) => (
                    <i key={i} />
                  ))}
                </>
              )}
            </div>
            {!change && <span className={ui.sr}>{count} coins</span>}
            <Choices {...board} />
          </>
        );
      }}
    </Game>
  );
}
