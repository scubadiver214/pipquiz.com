import { badgeNames } from "../pattern-lab/badges";
import styles from "./progress.module.css";
const labels: Record<string, string> = {
  ...badgeNames,
  "first-math": "First Math",
  "first-memory": "First Memory",
  "first-kindness": "First Kindness",
  "story-star": "Story Star",
  "practice-10": "Ten levels practiced",
  "three-in-a-row": "Three in a row",
};
export function Badges({ badges }: { badges: string[] }) {
  return badges.length ? (
    <div className={styles.parts}>
      {badges.map((b) => (
        <span className={styles.badge} key={b}>
          {labels[b] ?? b}
        </span>
      ))}
    </div>
  ) : null;
}
const names = ["Math", "Memory", "Kindness"];
export function StudioProgress({
  stars,
  threshold,
  tracks,
  showMeter = false,
}: {
  showMeter?: boolean;
  stars: number;
  threshold: number;
  tracks: string[];
}) {
  const missing = names.filter((name) => !tracks.includes(name.toLowerCase()));
  const left = Math.max(0, threshold - stars);
  return (
    <p>
      {showMeter && threshold > 0 && (
        <progress className={styles.meter} value={Math.min(stars, threshold)} max={threshold}
          aria-label="Stars toward Avatar Studio" />
      )}
      {stars} stars earned ·{" "}
      {left || missing.length ? (
        <>
          {left} stars to go{missing.length > 0 && ". Finish a level in " + missing.join(", ")}.
        </>
      ) : (
        "Avatar Studio is open!"
      )}
    </p>
  );
}
