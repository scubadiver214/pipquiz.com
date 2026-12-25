import Link from "next/link";

import { getSession } from "@/features/auth/session";
import styles from "@/features/learning-path/path.module.css";

const chapters = [
  ["Choose a goal","Tell us what you’d like to practice. We’ll suggest a place to start.","Maya’s goal: look carefully before choosing. Her path starts with matching shapes."],
  ["Pass the device","Your child sees one short activity at a time. They can ask for help or pause.","Pip’s card: ▲. Maya taps the triangle. There is no timer."],
  ["Come back","We save each turn. Choose Continue to pick up right here.","Maya paused after two sorting turns. On her next visit, Continue opens turn three."],
  ["See progress","See what they tried independently, where they used help and what comes next.","Maya matched four of five shapes independently. Next up: check the corners of shapes that look alike."],
];
export default async function Walkthrough({searchParams}:{searchParams:Promise<{chapter?:string}>}) {
  const value = Number((await searchParams).chapter);
  const index = Number.isInteger(value) && value>=1 && value<=4 ? value-1 : 0;
  const [title,caption,example] = chapters[index];
  const signedIn = !!await getSession();
  return <article className={styles.card}><p>Sample family · Chapter {index+1} of 4</p>
    <h1>{title}</h1><p>{caption}</p><blockquote>{example}</blockquote>
    <nav aria-label="Walkthrough">
      <form action="/how-it-works" method="get" className={styles.chapterControls}>
        <button type="submit" name="chapter" value={index} disabled={index === 0}>Back</button>
        <button type="submit" name="chapter" value={index === chapters.length - 1 ? 1 : index + 2}>
          {index === chapters.length - 1 ? "Replay" : "Next"}
        </button>
      </form>
      <div className={styles.familyLinks}>
        <Link href={signedIn ? "/account" : "/register"}>{signedIn ? "Return to my family" : "Set up my child"}</Link>
        <Link href="/sample-family.html">Try the interactive sample family</Link>
      </div>
    </nav>
  </article>;
}
