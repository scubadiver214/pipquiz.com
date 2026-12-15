import { useState } from "react";
import PictureGrid from "../../src/features/focus/PictureGrid";
import PipAvatar from "../../src/features/pip/PipAvatar";
import { games } from "../../src/features/star-watch/catalog";
import { profiles } from "./fixtures";
import { defaults, type Family } from "./family";
import Runner from "../../src/features/star-watch/StarWatch";
import Narration from "./Narration";
import { Avatar, PlayLink, Shapes, Suggestions, type Props } from "./Shared";
import styles from "./demo.module.css";

type ChildProps = Props & { screen: Extract<Family["screen"], { page: "child" }> };

function Gate({ dispatch }: Props) {
  const [digits, setDigits] = useState("");
  return (
    <section className={styles.narrow}>
      <h1>Switch to parent</h1>
      <p>Ask a parent to use the four-digit demo code.</p>
      <div className={styles.actions}>
        {["2", "4", "6", "8"].map(digit => <button className={styles.secondary} key={digit} onClick={() => {
          const code = digits.length === 4 ? digit : digits + digit;
          setDigits(code);
          if (code.length === 4) dispatch({ type: "unlock", code });
        }}>{digit}</button>)}
      </div>
      <p role="status">{digits.length === 4 ? "Try the demo code again." : digits.length + " of 4 digits"}</p>
      <button className={styles.link} onClick={() => dispatch({ type: "cancelGate" })}>Back to games</button>
    </section>
  );
}

export default function Child({ state, screen, dispatch }: ChildProps) {
  const { id, step, game } = screen;
  const { name } = profiles[id];
  const later = () => dispatch({ type: "later", id });
  const gate = () => dispatch({ type: "gate" });
  const { pip, sound } = state.preferences[id] ?? defaults;
  const clip = step === "ready" && id !== "leo" ? id : step === "intro" || step === "thanks" ? step : null;
  if (step === "gate") return <Gate state={state} dispatch={dispatch} />;
  if (step === "practice" || step === "freePractice" || step === "round") {
    const mode = step === "round" && screen.input && screen.form
      ? { kind: "round" as const, input: screen.input, form: screen.form } : { kind: "practice" as const };
    return <Runner mode={mode} onEnd={outcome => dispatch({ type: "finish", id, outcome })} />;
  }
  if (step === "games") return (
    <section className={styles.card}>
      <div className={styles.row}><Avatar id={id} /><h1>{game ? game.title : "Games for " + name}</h1></div>
      {game ? <>
        <h2>{game.start}</h2>
        <p>{game.skill} · {game.input} · About {game.duration}</p>
        <p>Local practice preview · {game.href}</p>
        {game.id === "focus" ? <>
          <h3>Find the hollow star.</h3>
          <PictureGrid cells={["star", "star", "star-dim", "star"]} prompt="Find the hollow star."
            preview={false} busy={false} onPick={() => dispatch({ type: "game", id })} />
        </> : <button className={styles.primary}
          onClick={() => dispatch({ type: "game", id })}>Finish demo practice</button>}
        <div><button className={styles.link} onClick={later}>Browse all games</button></div>
      </> : <div className={styles.games}>
        {games.map(item => (
          <div className={styles.choice} key={item.id}>
            <div><h3>{item.title}</h3><small>{item.skill}</small></div>
            <PlayLink id={id} dispatch={dispatch} game={item} />
          </div>
        ))}
      </div>}
      <button className={styles.link} onClick={gate}>Switch to parent</button>
    </section>
  );
  return (
    <section className={styles.narrow}>
      {step === "ready" && <>
        <Avatar id={id} size={124} />
        <h1>Hi {name}! Ready to play?</h1>
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => dispatch({ type: "ready", id })}>I’m ready</button>
          <button className={styles.secondary} onClick={later}>Maybe later</button>
        </div>
      </>}
      {step === "intro" && <>
        {pip && <PipAvatar size={104} state="idle" reduced />}
        <h1>{screen.retry ? "Let’s try together again!" : "Let’s try a few together!"}</h1>
        <p>Use one control for the whole game. Tap the picture or press Space or Enter when you see a star.</p>
        <Shapes />
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => dispatch({ type: "practice", id })}>Try it</button>
          <button className={styles.secondary} onClick={later}>Maybe later</button>
        </div>
      </>}
      {step === "prepared" && <>
        <Avatar id={id} size={108} />
        <h1>Ready for Star Watch?</h1>
        <p>Keep using the same controls. Play on your own. You can stop whenever you like.</p>
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => dispatch({ type: "begin", id })}>Start check-in</button>
          <button className={styles.secondary} onClick={later}>Maybe later</button>
        </div>
      </>}
      {(step === "rest" || step === "practiceRest") && <>
        <h1>Take your time</h1>
        <p>Play when you’re ready, or choose another game.</p>
        <div className={styles.actions}>
          {step === "practiceRest"
            ? <button className={styles.primary} onClick={() => dispatch({ type: "practice", id })}>Restart practice</button>
            : <button className={styles.primary} onClick={() => dispatch({ type: "freePractice", id })}>Practice for fun</button>}
          <button className={styles.secondary} onClick={later}>Browse all games</button>
        </div>
      </>}
      {step === "thanks" && <>
        {pip && <PipAvatar size={104} state="idle" reduced />}
        <h1>Thanks for playing!</h1>
        <Suggestions state={state} dispatch={dispatch} id={id} />
      </>}
      {sound && clip && <Narration clip={clip} />}
      <button className={styles.link} onClick={gate}>{step === "ready" ? "Wrong profile? Ask a parent" : "Switch to parent"}</button>
    </section>
  );
}
