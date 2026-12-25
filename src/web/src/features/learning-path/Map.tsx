import { stops } from "./model";
import styles from "./path.module.css";

export default function PathMap({ lessons, turn }: {lessons:string[]; turn:number}) {
  return <ol className={styles.map} aria-label="Learning path">{lessons.map((id,i) =>
    <li key={id} aria-current={i===Math.floor(turn/5) ? "step" : undefined}>
      <b>{turn >= (i+1)*5 ? "✓" : i+1}</b>{stops[id]}</li>)}</ol>;
}
