"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GameProps } from "@/features/play/ActivityPage";
import PlayCard from "@/features/play/PlayCard";
import AfterLevel from "@/features/play/AfterLevel";
import { usePlaySession } from "@/features/play/usePlaySession";
import PictureGrid, { type Picture } from "./PictureGrid";
import styles from "./focus.module.css";

type Board = { cells: Picture[]; before?: Picture[] };

export default function FocusPlay({ level, hasNextLevel, child, bestStars, motionPilot }: GameProps) {
  const play = usePlaySession<Board>("focus", level, bestStars);
  const { item } = play;
  const [revealedItem, setRevealedItem] = useState<string | null>(null);
  const before = revealedItem === item?.id ? undefined : item?.config.before;
  const area = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  // When an activated tile leaves the DOM, continue at the new board, Ready
  // button or result. Leave focus alone if the player has tabbed elsewhere.
  useEffect(() => {
    if (play.busy || !restoreFocus.current) return;
    restoreFocus.current = false;
    if (document.activeElement === document.body) {
      area.current?.querySelector<HTMLElement>("[data-focus-entry]")?.focus();
    }
  }, [item?.id, before, play.busy, play.stars]);

  return (
    <div className={styles.game} ref={area}>
      <nav aria-label="Focus Find levels" className={styles.crumb}>
        <Link href="/play/focus" prefetch={false}>Focus Find</Link><span>Level {level}</span>
      </nav>
      <PlayCard motionEnabled={motionPilot} child={child} title="Focus Find" play={play}>
        {item && <>
          <button className={styles.changePictures} disabled={play.busy} onClick={() => {
            setRevealedItem(null);
            void play.changePictures();
          }}>Change pictures</button>
          {before && <p>Look at the pictures, then press Ready.</p>}
          <PictureGrid key={item.id} cells={before ?? item.config.cells}
            preview={Boolean(before)} busy={play.busy} prompt={item.prompt}
            onPick={index => { restoreFocus.current = true; void play.attempt({ index, itemId: item.id }); }} />
          {before && <button data-focus-entry onClick={() => {
            restoreFocus.current = true;
            setRevealedItem(item.id);
          }}>Ready</button>}
        </>}
      </PlayCard>
      {play.stars !== null && <AfterLevel activity="focus" level={level} hasNextLevel={hasNextLevel} />}
    </div>
  );
}
