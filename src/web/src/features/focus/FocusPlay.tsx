"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GameProps } from "@/features/play/ActivityPage";
import PlayCard from "@/features/play/PlayCard";
import { usePlaySession } from "@/features/play/usePlaySession";
import PictureGrid, { type Picture } from "./PictureGrid";
import styles from "./focus.module.css";

type Board = { cells: Picture[]; before?: Picture[] };

export default function FocusPlay({ level, hasNextLevel, child, bestStars }: GameProps) {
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
      <PlayCard child={child} title="Focus Find" play={play}>
        {item && <>
          {before && <p>Look at the pictures, then press Ready.</p>}
          <PictureGrid key={item.id} cells={before ?? item.config.cells}
            preview={Boolean(before)} busy={play.busy} prompt={item.prompt}
            onPick={index => { restoreFocus.current = true; void play.attempt({ index }); }} />
          {before && <button data-focus-entry onClick={() => {
            restoreFocus.current = true;
            setRevealedItem(item.id);
          }}>Ready</button>}
        </>}
      </PlayCard>
      {play.stars !== null && <nav aria-label="After this level" className={styles.next}>
        {hasNextLevel && <Link href={`/play/focus?level=${level + 1}`} prefetch={false} data-focus-entry>
          Play level {level + 1}
        </Link>}
        <Link href="/hub" prefetch={false} data-focus-entry>Back to hub</Link>
      </nav>}
    </div>
  );
}
