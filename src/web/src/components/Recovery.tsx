import Link from "next/link";
import Logo from "./Logo";
import styles from "./recovery.module.css";

export default function Recovery({ retry }: { retry?: () => void }) {
  return (
    <main className={styles.card} id="main">
      <Logo />
      <h1>{retry ? "We couldn’t load this page" : "Page not found"}</h1>
      <p>{retry ? "Check your connection and try again." : "Check the link or head back to PipQuiz."}</p>
      <div>
        {retry && <button type="button" onClick={retry}>Try again</button>}
        <Link href="/">Go home</Link>
      </div>
    </main>
  );
}
