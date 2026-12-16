import type { ReactNode } from "react";
import styles from "./intro.module.css";

export default function PageIntro({ title, caption, art }: {
  title: string;
  caption: string;
  art: ReactNode;
}) {
  return (
    <div className={styles.intro}>
      <div className={styles.art} aria-hidden="true">{art}</div>
      <div>
        <h1>{title}</h1>
        <p>{caption}</p>
      </div>
    </div>
  );
}
