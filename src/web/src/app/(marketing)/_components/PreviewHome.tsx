import Link from "next/link";
import type { ReactNode } from "react";
import Icon from "@/components/Icon";
import BonusSection from "@/features/bonus/BonusSection";
import { Tile } from "@/features/pattern-lab/Tile";
import PipArt from "@/features/pip/PipArt";
import { gesture } from "@/features/pip/pipRig";
import type { Audience } from "@/features/tour/Tour";
import TourButton from "@/features/tour/TourButton";
import styles from "./preview.module.css";

const actions: Record<Audience, string> = {
  guest: "Get started",
  parent: "Finish setup",
  setup: "Choose a player",
  verified: "Play today’s games",
};

const steps = [
  ["Set up your account", "A parent signs up and confirms their email with the link we send."],
  ["Choose a player", "Add a nickname and age group in Account. Open Choose a player and pick their name."],
  ["Play one level", "Pick a game from today’s pair in the hub. Choose Hint me for Pip’s help or take a break along the way."],
  ["Look back together", "See which games your child tried. Ask them to show you how they solved a tricky puzzle."],
];

function HeroArt() {
  return (
    <div className={styles.art}>
      <svg viewBox="0 0 500 440" aria-hidden="true" className={styles.sketch}>
        <ellipse cx="250" cy="226" rx="238" ry="154" transform="rotate(-23 250 226)"
          stroke="white" strokeOpacity=".85" strokeDasharray="6 7" fill="none" />
        <path d="M67 30q3 32 31 35-28 4-31 35-4-31-31-35 27-3 31-35M428 276q2 18 19 21-17 3-19 21-2-18-20-21 18-3 20-21" fill="#ffda7c" />
        <path d="M51 240l-13 16 16 13 13-16zM390 46l15-17m-6 30 25-6m-50-17 3-20"
          fill="none" stroke="white" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="454" cy="161" r="9" fill="#ff9da4" />
        <circle cx="128" cy="43" r="5" fill="white" />
      </svg>
      <div className={styles.pip}>
        <PipArt state="idle" pose={gesture(.4)} reduced />
      </div>
      <Link href="/bonus/pattern-lab" prefetch={false} className={styles.demo}>
        <Tile pattern="0sod" />
        <span>Try Pattern Lab <Icon name="arrowRight" size={14} /><small>No sign-up needed</small></span>
      </Link>
    </div>
  );
}

function FamilyGuide({ audience }: { audience: Audience }) {
  return (
    <>
      <section className={styles.steps} id="how-it-works" aria-labelledby="step-title">
        <div className="n-wrap">
          <span className="n-tag">How it works</span>
          <h2 className="n-title" id="step-title">Your first game together</h2>
          <ol>
            {steps.map(([title, body], index) => (
              <li key={title}>
                <span aria-hidden="true">{index + 1}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={styles.parents} id="for-parents" aria-labelledby="parent-title">
        <div className={styles.split + " n-wrap"}>
          <div>
            <span className="n-tag">For parents</span>
            <h2 className="n-title" id="parent-title">What did they practice this week?</h2>
            <p>
              Open the Parent Dashboard to see puzzles solved, first guesses and hints by game.
              Choose a child and a date range, or opt in to a weekly email.
            </p>
            <div className={styles.actions}>
              <TourButton audience={audience} />
              {(audience === "setup" || audience === "verified") &&
                <Link className={styles.more} href="/account/reports">View progress</Link>}
            </div>
          </div>
          {/* Recap of the existing v2 tour's progress chapter, separate from family data. */}
          <figure className={styles.report}>
            <figcaption>Example from the tour</figcaption>
            <h3>Alex’s practice</h3>
            <dl>
              <div><dt><Icon name="bricks" /> Shape Shop</dt><dd>3 solved</dd></div>
              <div><dt><Icon name="map" /> Pirate Math</dt><dd>3 solved</dd></div>
            </dl>
            <p>Alex solved 6 puzzles and got 6 of 7 guesses right.</p>
          </figure>
        </div>
      </section>
    </>
  );
}

function Questions() {
  return (
    <section className={styles.split + " n-wrap " + styles.faq} aria-labelledby="questions-title">
      <div>
        <span className="n-tag">Common questions</span>
        <h2 id="questions-title" className="n-title">Before you play</h2>
        <p>Have another question? <Link href="/contact">Write to us</Link>.</p>
      </div>
      <div>
        <details>
          <summary>What ages is PipQuiz for?</summary>
          <p>Choose Sprout for ages 7 to 9 or Scout for ages 10 to 12. You can change the age group in Account.</p>
        </details>
        <details>
          <summary>Can we try a game first?</summary>
          <p>Yes. Start with <Link href="/bonus/pattern-lab" prefetch={false}>Pattern Lab</Link>. Turn the tiles to match the picture. Guest progress stays in this browser.</p>
        </details>
        <details>
          <summary>Who can see my child’s progress?</summary>
          <p>Stars stay in your household. Switching from child mode to parent reports requires your password. Read the <Link href="/privacy">privacy notice</Link>.</p>
        </details>
        <details>
          <summary>What do the scores mean?</summary>
          <p>Scores describe what happened in a game. PipQuiz can’t diagnose ADHD or tell you how your child will do in school.</p>
        </details>
      </div>
    </section>
  );
}

type Props = { audience: Audience; start: string; resume?: ReactNode; catalog: ReactNode };

export default function PreviewHome({ start, audience, catalog, resume }: Props) {
  return (
    <div className={styles.home}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.split + " n-wrap"}>
          <div>
            <p className={styles.eyebrow}><Icon name="star" size={17} /> For ages 7 to 12</p>
            <h1 id="hero-title">Build focus<br />through <em>play.</em></h1>
            <p className={styles.lead}>
              Spot a change, remember a pattern or solve a puzzle with Pip. Short games fit into
              about ten minutes a day, with room to try again.
            </p>
            <div className={styles.actions}>
              {resume}
              <Link className="n-action" href={start}>{actions[audience]} <Icon name="arrowRight" size={16} /></Link>
              <a className={styles.more} href="#activities">Explore games</a>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>
      <div className={styles.ribbon}>
        <ul className="n-wrap" aria-label="Skills to practice">
          {["Attention", "Memory", "Math", "Problem solving"].map(skill => <li key={skill}>{skill}</li>)}
        </ul>
      </div>
      <section className={styles.mission + " n-wrap"} aria-labelledby="mission-title">
        <span className="n-tag">Why PipQuiz</span>
        <h2 id="mission-title" className="n-title">One small challenge at a time</h2>
        <p>In Memory Garden, a child might whisper the flower colors to remember them. In Shape Shop, they might count corners. Each game gives kids a chance to find a strategy that works for them.</p>
      </section>
      {catalog}
      <div className="n-wrap"><BonusSection /></div>
      <FamilyGuide audience={audience} />
      <Questions />
      <section className={styles.end} aria-labelledby="next-title">
        <div className="n-wrap">
          <h2 id="next-title" className="n-title">{audience === "guest" ? "Ready for your first game?" : "Ready to play?"}</h2>
          <Link className="n-action" href={start}>
            {audience === "guest" ? "Create a parent account" : audience === "verified" ? "Open the game hub" : actions[audience]}
            <Icon name="arrowRight" size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
