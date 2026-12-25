"use client";
import type { GameProps } from "../play/ActivityPage";
import { Game, Choices, type Options } from "../play/Game";
export default function KindnessPlay(props: GameProps) {
  return (
    <Game<Options> {...props}>{(board) => <Choices {...board} />}</Game>
  );
}
