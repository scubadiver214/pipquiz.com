import Link from "next/link";
import Scoreboard from "@/features/progress/Scoreboard";
import styles from "@/features/progress/progress.module.css";
export default function Page(){
  return <div className={styles.page}><h1>Your family</h1><Scoreboard/><Link href="/hub" prefetch={false}>Back to hub</Link></div>;
}
