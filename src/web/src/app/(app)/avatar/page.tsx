import {redirect} from "next/navigation";
import {getChildren} from "@/features/children/server";
import Editor from "@/features/avatar/Editor";
import styles from "@/features/progress/progress.module.css";
export default async function Page(){
  const player=(await getChildren())?.children.find(c=>c.active);
  if(!player)redirect("/hub?choose=1");
  return <div className={styles.page}><h1>Avatar Studio</h1><Editor childId={player.id}/></div>;
}
