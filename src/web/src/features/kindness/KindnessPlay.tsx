"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";
export default function KindnessPlay(props: GameProps) {
  return (
    <Game<Options & { scene: string }> {...props}>
      {(board) => (
        <>
          <p>{board.config.scene}</p>
          <Choices {...board} />
        </>
      )}
    </Game>
  );
}
