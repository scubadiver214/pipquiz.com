import { Pip } from "../bonus/Pip";
import type { Tier } from "./engine";
import styles from "./pips.module.css";

export function LevelIcon({ tier }: { tier: Tier }) {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {tier === "tiny" && (
        <g stroke="#266653">
          <path d="M20 32V20" />
          <path d="M20 25C10 26 6 20 6 12Q20 12 20 25Z" fill="#91e4a5" />
          <path d="M20 20C19 11 26 6 34 6Q34 20 20 20Z" fill="#57d59c" />
          <path d="M10 34Q20 29 30 34" />
        </g>
      )}
      {tier === "little" && (
        <g stroke="#93411e">
          <path
            d="M20 3l5.3 10.5L37 15.4l-8.6 8.4 2 12L20 30l-10.4 5.8 2-12L3 15.4l11.7-1.9Z"
            fill="#ffd354"
          />
          <path d="M15 20v1m10-1v1m-8 3q3 3 6 0" />
        </g>
      )}
      {tier === "brainy" && (
        <g stroke="#315687">
          <path d="M15 29h10c0-6 6-6 6-14a11 11 0 0 0-22 0c0 8 6 8 6 14Z" fill="#99dbff" />
          <path d="M16 32h8m-6 3h4m-2-6V19m-4-3 4 3 4-3M4 15H2m36 0h-2M7 5l-2-2m28 2 2-2" />
        </g>
      )}
      {tier === "master" && (
        <g stroke="#633294">
          <path d="M8 29 4 12l10 6 6-11 6 11 10-6-4 17Z" fill="#cbadff" />
          <path d="M9 33h22m-11-9v-2" />
          <circle cx="20" cy="6" r="2.5" fill="#ffd667" />
        </g>
      )}
    </svg>
  );
}

export function ExampleArt({ multiply }: { multiply: boolean }) {
  return (
    <div className={styles.art} aria-hidden="true">
      <svg viewBox="0 0 420 190" fill="none" strokeLinecap="round">
        <path d="M35 142C-15 94 87 52 154 67S331-13 386 74c61 97-281 139-351 68Z" fill="#e6e0ff" />
        <path d="m65 68 12 16m1-28 11 21m250 23 10-14m1 24 17-8" stroke="#7662e6" strokeWidth="6" />
        <path
          d="M112 18q2 20 19 21-17 2-19 22-3-20-20-22 17-2 20-21ZM378 32q2 20 19 21-17 2-19 22-3-20-20-22 17-2 20-21Z"
          fill="#ffc642"
          stroke="#d68c17"
          strokeWidth="2"
        />
        <circle cx="45" cy="96" r="6" fill="#ff927f" />
        <circle cx="312" cy="43" r="5" fill="#56c9ac" />
      </svg>
      <Pip size={138} />
      <div className={styles.exampleTiles}>
        <b>2</b>
        {multiply ? "×" : "+"}
        <b>3</b>=<b>{multiply ? 6 : 5}</b>
      </div>
    </div>
  );
}
