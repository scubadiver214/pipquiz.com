"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import PencilKid, { starter } from "../avatar/PencilKid";
import PipAvatar from "../pip/PipAvatar";
import type { Player } from "./server";
import Runner from "./StarWatch";
import Shape from "./Shape";
import { passed, type Input, type Outcome } from "./runner";
import { score, type Form } from "./scoring";
import { suggest, type Game } from "./catalog";
import styles from "./site.module.css";

type Attempt = { id: string; input: Input; practice: boolean[] };
type State =
  | { step: "ready" | "intro" | "practice" | "retry" | "rest" | "waiting" | "closed" }
  | { step: "prepared" | "retryStart"; attempt: Attempt }
  | { step: "round"; attempt: Attempt; form: Form }
  | { step: "retrySave"; id: string; outcome: Outcome; form: Form }
  | { step: "thanks"; game: Game };

function localVoice() {
  if (!("speechSynthesis" in window)) return;
  return speechSynthesis.getVoices().find(v => v.localService && v.lang.startsWith("en"));
}

function listenForVoices(update: () => void) {
  if (!("speechSynthesis" in window)) return () => {};
  speechSynthesis.addEventListener("voiceschanged", update);
  return () => speechSynthesis.removeEventListener("voiceschanged", update);
}

function speakLocal(line: string) {
  if (!("speechSynthesis" in window)) return;
  const voice = localVoice();
  if (!voice) return;
  speechSynthesis.cancel();
  const message = new SpeechSynthesisUtterance(line);
  message.voice = voice;
  speechSynthesis.speak(message);
}

export default function CheckIn({ player }: { player: Player }) {
  const [state, setState] = useState<State>({ step: "ready" });
  const tries = useRef(0);
  const pending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const url = "/api/star-watch/" + player.id;
  const { step } = state;
  const audio = useSyncExternalStore(listenForVoices, () => player.soundOn && !!localVoice(), () => false);
  const greeting = "Hi " + player.displayName + "! Ready to play?";
  const line = step === "ready" ? greeting : step === "intro" || step === "retry"
    ? "Tap the star. Let the moon go by. Let’s try a few together!" : step === "thanks" ? "Thanks for playing!" : "";

  useEffect(() => {
    try { sessionStorage.setItem("watch-skipped", player.id); } catch { /* Optional visit preference. */ }
  }, [player.id]);

  useEffect(() => {
    heading.current?.focus();
    if (!audio || !line) return;
    speakLocal(line);
    return () => speechSynthesis.cancel();
  }, [line, audio, step]);

  function practiceDone(result: Outcome) {
    if ("reason" in result) return setState({ step: "rest" });
    if (!passed(result.presses) || !result.input)
      return setState({ step: ++tries.current < 2 ? "retry" : "rest" });
    setState({ step: "prepared", attempt: {
      id: crypto.randomUUID(), input: result.input, practice: result.presses,
    } });
  }

  async function start(attempt: Attempt) {
    if (pending.current) return;
    pending.current = true;
    setState({ step: "waiting" });
    try {
      const response = await fetch(url + "/start", {
        signal: AbortSignal.timeout(12000), method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(attempt),
      });
      if (response.status >= 500) throw new Error();
      if (!response.ok) return setState({ step: "closed" });
      const { form } = await response.json();
      setState({ step: "round", attempt, form });
    } catch {
      setState({ step: "retryStart", attempt });
    } finally {
      pending.current = false;
    }
  }

  async function save(id: string, outcome: Outcome, form: Form) {
    if (pending.current) return;
    pending.current = true;
    setState({ step: "waiting" });
    try {
      const response = await fetch(url + "/runs/" + id, {
        signal: AbortSignal.timeout(12000), method: "PUT", headers: { "Content-Type": "application/json" }, keepalive: true,
        body: JSON.stringify("reason" in outcome ? outcome : { presses: outcome.presses }),
      });
      if (response.status >= 500) throw new Error();
      if (!response.ok) return setState({ step: "closed" });
      const result = "reason" in outcome ? null : score(outcome.presses, undefined, form);
      if (!result || !("counts" in result)) return setState({ step: "rest" });
      setState({ step: "thanks", game: suggest(result.counts).game });
    } catch {
      setState({ step: "retrySave", id, outcome, form });
    } finally {
      pending.current = false;
    }
  }

  if (state.step === "practice") return <Runner key="practice" mode={{ kind: "practice" }} onEnd={practiceDone} />;
  if (state.step === "round") return <Runner key={state.attempt.id}
    mode={{ kind: "round", input: state.attempt.input, form: state.form }}
    onEnd={outcome => save(state.attempt.id, outcome, state.form)} />;

  const done = step === "rest" || step === "closed" || step === "thanks" || step === "retrySave";
  return <main className={styles.stage}><section className={styles.welcome}>
    <strong>Pip’s Star Watch</strong>
    <div className={styles.art}>
      {step === "ready" && <PencilKid look={player.avatar ?? starter} size={112} />}
      {player.pip && <PipAvatar size={110} reduced state="idle" />}
    </div>
    <h1 tabIndex={-1} ref={heading}>{step === "ready" ? greeting :
      step === "waiting" ? "One moment…" : done ? "Thanks for playing!" :
      step === "intro" || step === "retry" ? "Let’s try a few together!" : "Ready for Star Watch?"}</h1>
    {(step === "intro" || step === "retry") && <>
      <div className={styles.rules}>
        <div><Shape name="star" />Tap the star</div>
        <div><Shape name="moon" />Let the moon go by</div>
      </div>
      <p>Tap, click or press Space. Use the same control each time.</p>
    </>}
    {step === "prepared" && <p>Play on your own for 90 seconds. Stop whenever you like.</p>}
    {step === "rest" && <p>Let’s take a break. You can play a different game now.</p>}
    {step === "closed" && <p>This check-in is unavailable. Let’s choose another game.</p>}
    {(step === "retrySave" || step === "retryStart") && <p role="alert">We couldn’t reach PipQuiz. Check your connection and try again.</p>}
    <div className={styles.row}>
      {step === "ready" && <button className={styles.primary} onClick={() => setState({ step: "intro" })}>I’m ready</button>}
      {(step === "intro" || step === "retry") &&
        <button className={styles.primary} onClick={() => setState({ step: "practice" })}>{step === "retry" ? "Try again" : "Try it"}</button>}
      {(state.step === "prepared" || state.step === "retryStart") && <button className={styles.primary}
        onClick={() => start(state.attempt)}>{step === "prepared" ? "Start check-in" : "Try again"}</button>}
      {state.step === "retrySave" && <button onClick={() => save(state.id, state.outcome, state.form)}>Try saving again</button>}
      {state.step === "thanks" && <a className={styles.primary} href={state.game.href}>Play {state.game.title}</a>}
      {step !== "waiting" && <a href="/hub?skipWatch=1">{done ? "Browse all games" : "Maybe later"}</a>}
      {audio && line && <button onClick={() => speakLocal(line)}>Listen</button>}
    </div>
    {step !== "waiting" && <a href={"/account/focus?child=" + player.id}>{done ? "Parent report" : "Wrong player? Ask a parent"}</a>}
  </section></main>;
}
