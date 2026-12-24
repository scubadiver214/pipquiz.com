"use client";

import type { Child } from "../children/api";
import PlayCard from "./PlayCard";
import { usePlaySession } from "./usePlaySession";
import styles from "./play.module.css";

type CountConfig = { pictures: string[]; choices: { id: string; label: string }[] };

export default function SamplePlay({ child, motionEnabled }: { child: Child; motionEnabled?: boolean }) {
  const play = usePlaySession<CountConfig>("sample");
  const { item } = play;
  return (
    <PlayCard motionEnabled={motionEnabled} child={child} title="Count with Pip" play={play}>
      {item && (
        <>
          <div className={styles.pictures}>{item.config.pictures.join(" ")}</div>
          <div className={styles.choices} role="group" aria-label="Choose a number">
            {item.config.choices.map(choice => (
              <button key={choice.id} disabled={play.busy}
                onClick={() => play.attempt({ choiceId: choice.id })}>{choice.label}</button>
            ))}
          </div>
        </>
      )}
    </PlayCard>
  );
}
