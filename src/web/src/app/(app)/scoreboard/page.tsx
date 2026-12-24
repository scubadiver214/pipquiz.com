import Link from "next/link";
import PageIntro from "@/components/nori/PageIntro";
import GameArt from "@/features/catalog/GameArt";
import Scoreboard from "@/features/progress/Scoreboard";
import styles from "@/features/progress/progress.module.css";

export default async function Page() {
  return (
    <div className={styles.page}>
      <PageIntro title="Your family" caption="Stars and badges stay in your family."
        art={<GameArt id="focus" />} />
      <Scoreboard />
      <Link href="/hub" prefetch={false}>Back to hub</Link>
    </div>
  );
}
