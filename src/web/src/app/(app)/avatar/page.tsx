import { redirect } from "next/navigation";
import PageIntro from "@/components/nori/PageIntro";
import Editor from "@/features/avatar/Editor";
import GameArt from "@/features/catalog/GameArt";
import { getChildren } from "@/features/children/server";
import styles from "@/features/progress/progress.module.css";

export default async function Page() {
  const player = (await getChildren())?.children.find(c => c.active);
  if (!player) redirect("/hub?choose=1");
  return (
    <div className={styles.page}>
      <PageIntro title="Avatar Studio" caption="Try a new look and save your favorite."
        art={<GameArt id="pencil" />} />
      <Editor childId={player.id} />
    </div>
  );
}
