import { Pip } from "./Pip";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Tile } from "../pattern-lab/Tile";
import styles from "./bonus.module.css";

export default function BonusSection() {
  return (
    <section className={styles.bonus} aria-labelledby="bonus-games">
      <h2 id="bonus-games">Bonus games</h2>
      <Link className={styles.card} href="/bonus/pips-math-puzzle" prefetch={false}>
        <span className={styles.art} aria-hidden="true">
          <Pip size={94} />
          <span>+</span>
          <span>×</span>
        </span>
        <span className={styles.description}>
          <strong>Pips Math Puzzle</strong>
          <span>Find the sums or products, then use your answers to solve one last puzzle.</span>
        </span>
        <span className={styles.action}>
          Play for fun <Icon name="arrowRight" size={18} />
        </span>
      </Link>
      <Link className={styles.card + " " + styles.pattern} href="/bonus/pattern-lab" prefetch={false}>
        <span className={styles.tiles} aria-hidden="true">
          <Tile pattern="0sod" />
          <Tile pattern="ppo1" />
        </span>
        <span className={styles.description}>
          <strong>Pip’s Pattern Lab</strong>
          <span>Turn and arrange colorful tiles to match Pip’s picture.</span>
        </span>
        <span className={styles.action}>
          Play for fun <Icon name="arrowRight" size={18} />
        </span>
      </Link>
    </section>
  );
}
