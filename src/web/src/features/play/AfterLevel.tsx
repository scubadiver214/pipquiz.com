"use client";

import Link from "next/link";
import { useRef } from "react";
import AutoAdvanceNotice from "./AutoAdvanceNotice";
import styles from "../focus/focus.module.css";

export default function AfterLevel({ activity, level, hasNextLevel }: {
  activity: string;
  level: number;
  hasNextLevel: boolean;
}) {
  const next = useRef<HTMLAnchorElement>(null);
  return (
    <>
      {hasNextLevel && <AutoAdvanceNotice label={`Level ${level + 1}`} advance={() => next.current?.click()} />}
      <nav aria-label="After this level" className={styles.next}>
        {hasNextLevel && (
          <Link ref={next} href={`/play/${activity}?level=${level + 1}`} prefetch={false} data-focus-entry>
            Play level {level + 1}
          </Link>
        )}
        <Link href="/hub" prefetch={false} data-focus-entry>Back to hub</Link>
      </nav>
    </>
  );
}
