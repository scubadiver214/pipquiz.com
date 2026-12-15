import type { ReactNode } from "react";
import styles from "./account.module.css";

type Props = {
  title: string;
  description?: string;
  children: ReactNode;
};

export default function AccountRow({ title, description, children }: Props) {
  return (
    <div>
      <h2 className={styles.heading}>{title}</h2>
      {description && <p className={styles.description}>{description}</p>}
      <div className={styles.row} role="region" aria-label={title}>{children}</div>
    </div>
  );
}
