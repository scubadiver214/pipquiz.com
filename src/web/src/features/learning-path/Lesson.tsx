"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { preferences } from "../pip/pipApi";
import ReadAloud from "../pip/lessons/ReadAloud";
import PencilKid, {starter,type Appearance} from "../avatar/PencilKid";
import Visit from "./Visit";
import PathMap from "./Map";
import styles from "./path.module.css";
import { boardFor, stops, evidence, bookmark, type PathState } from "./model";

type Action = {run:string; actionId: string; revision: number; kind: string; choice: number | null};

export default function Lesson({id, name, initial, soundOn, avatar, returning}: {returning:boolean; avatar:Appearance|null; soundOn:boolean; id:string; name:string; initial:PathState}) {
  const [state, setState] = useState(initial);
  const [confirmed, setConfirmed] = useState(returning);
  const prefs = useQuery(preferences(id)).data;
  const [model, setModel] = useState(returning && initial.turn%5===0 && !initial.actions.some(a=>a.turn===initial.turn && (a.kind==="hint" || a.kind==="choose" || a.kind==="start")));
  const [demoMessage, setDemoMessage] = useState("");
  const [highlight,setHighlight] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [message, setMessage] = useState("");
  const [blocked, setBlocked] = useState(true);
  const sending = useRef(false);
  const prefix = "pq-path:" + id + ":";
  const sync = useCallback(async (action: Action) => {
    if (sending.current) return;
    sending.current = true;
    setBlocked(true);
    const key = prefix + action.actionId;
    try {
      const response = await fetch("/api/learning-path/"+id+"/actions", {
        method: "POST", headers: {"Content-Type":"application/json"}, body:JSON.stringify(action),
      });
      if (response.status === 409) {
        localStorage.setItem("conflict:"+key, JSON.stringify(action));
        localStorage.removeItem(key);
        setMessage("Another visit changed this lesson. Your attempt was kept on this device. Reload to continue from the saved turn.");
        return;
      }
      if (!response.ok) throw new Error();
      const next: PathState = await response.json();
      localStorage.removeItem(key);
      setState(next);
      if (action.kind === "start") setModel(false);
      if (next.actions.at(-1)?.resolved && next.turn % 5 === 0) setCelebrate(true);
      setMessage("Saved");
      setBlocked(false);
    } catch {
      setMessage("Saved on this device · waiting to sync. Reconnect and retry.");
    } finally { sending.current = false; }
  }, [id, prefix]);

  const recover = useCallback(() => {
    try {
      const pending = Object.keys(localStorage).find(k => k.startsWith(prefix));
      if (pending) void sync(JSON.parse(localStorage.getItem(pending)!));
      else setBlocked(false);
    } catch { setMessage("Device storage is unavailable. Enable it to save practice."); }
  }, [prefix,sync]);
  useEffect(() => {
    const timer = window.setTimeout(recover,0);
    window.addEventListener("online", recover);
    return () => { window.clearTimeout(timer); window.removeEventListener("online", recover); };
  }, [recover]);

  function act(kind: string, choice: number | null = null) {
    if (blocked || sending.current) return;
    const action = {run:state.run,kind,choice,revision:state.revision,actionId:crypto.randomUUID()};
    try { localStorage.setItem(prefix+action.actionId, JSON.stringify(action)); }
    catch { setMessage("Could not save this turn on the device. Please try again."); return; }
    setMessage("Saving…");
    void sync(action);
  }
  const turnActions = state.actions.filter(a => a.turn === state.turn);
  const errors = turnActions.filter(a => a.kind === "choose").length;
  const finished = state.turn === state.lessons.length*5;
  const lesson = Math.min(Math.floor(state.turn/5), state.lessons.length-1);
  const board = boardFor(state.lessons[lesson], state.turn);
  const previous = state.actions.findLast(a => a.resolved);
  const lastBoard = previous && boardFor(state.lessons[Math.floor(previous.turn/5)],previous.turn);
  const previousEvidence = evidence(state.actions.filter(a => a.turn >= state.turn-5 && a.turn < state.turn));
  const spoken = soundOn && prefs?.enabled && prefs.sound && prefs.narration;
  const recap = finished ? "Your journey is complete." : bookmark(state)+". "+state.turn%5+" of 5 turns done. "+board.instruction;
  const warmup = turnActions.some(a=>a.kind==="warmup");
  const practiceTarget = warmup ? 0 : 1;
  const intro = () => {
    setConfirmed(true);
    setModel(!finished && !state.paused && state.turn%5===0 && !turnActions.some(a=>a.kind==="choose" || a.kind==="hint" || a.kind==="start"));
  };
  return <section className={styles.card}><header className={styles.lessonHeader}><a className="n-action" href="/hub">← Back to games</a><span>Look twice with Pip</span></header>
    <Visit child={id} run={state.run}/>

    {(!model || finished || celebrate) && <PathMap lessons={state.lessons} turn={state.turn}/>}
    {!confirmed ? <><PencilKid look={avatar ?? starter} size={80}/><h1>It’s {name}’s turn</h1><p>{recap}</p>
      {spoken && <ReadAloud text={recap} label="Hear my recap"/>}
      <button disabled={blocked} onClick={intro}>That’s me</button> <Link href="/hub?choose=1">Switch player</Link></>
    : finished || celebrate ? <><h1>{finished ? "You finished your journey!" : "You checked the rule!"}</h1>
      {previous && lastBoard && <p className={styles.rule}>Your last match<strong>{lastBoard.icons[previous.target]}</strong></p>}
      {finished && <><button onClick={()=>setHighlight(!highlight)}>{highlight ? "Close highlight" : "Replay my highlight"}</button>
        {highlight && <ol>{state.lessons.map((id,i)=>{
          const final=state.actions.find(a=>a.turn===i*5+4 && a.resolved);
          if (!final) return null;
          const picture=boardFor(id,final.turn);
          return <li key={id}>{stops[id]}: {picture.icons[final.target]} matched {picture.labels[final.target]}.</li>;
        })}</ol>}</>}
      {finished ? <p>{new Date(previous!.at).toLocaleDateString()} · You used the card in {state.lessons.map(id=>stops[id]).join(", ")}.</p>
      : <button onClick={() => {setCelebrate(false);setModel(true);setDemoMessage("");}}>Next lesson: {stops[state.lessons[lesson]]}</button>}</>
    : state.paused ? <><h1>Take a break, {name}.</h1><p>{state.turn%5} of 5 done.</p><button disabled={blocked} onClick={() => act("resume")}>{bookmark(state)}</button></>
    : model ? <><h1>Which one matches Pip’s card?</h1>
      {spoken && <ReadAloud text={"Pip’s card shows " + board.labels[practiceTarget] + ". Tap the one that matches."} label="Listen"/>}
      <div className={styles.rule}>Pip’s card<strong aria-hidden="true">{board.icons[practiceTarget]}</strong>{board.labels[practiceTarget]}</div>
      <div className={styles.choices}>{[0,1].map(i =>
        <button key={i} disabled={blocked} onClick={() => {
          if (warmup) act("warmup-answer", i);
          else if (i === practiceTarget) act("start");
          setDemoMessage(i === practiceTarget ? "" : "Look at Pip’s card. Try the other one.");
        }}>
          <b aria-hidden="true">{board.icons[i]}</b>{board.labels[i]}
        </button>)}</div>
      <p role="status">{demoMessage}</p>
      {warmup && turnActions.some(a => a.kind === "warmup-answer" && a.choice === practiceTarget) &&
        <button disabled={blocked} onClick={()=>act("start")}>That matches! Let’s play</button>}
      {!warmup && previousEvidence.supported >= 3 && <button disabled={blocked} onClick={()=>act("warmup")}>Try an easier warm-up</button>}
      {previousEvidence.independent === 5 && !turnActions.some(a => a.kind === "harder") &&
        <button disabled={blocked} onClick={()=>act("harder")}>Try a harder round</button>}</>
    : <><h1>{board.instruction}</h1><p>Turn {state.turn%5+1} of 5 · Pause. Look at the rule. Choose.</p>
      {spoken && <ReadAloud text={board.instruction+" Pause. Look at the rule. Choose."}/>}
      <div className={styles.rule}>Rule card<strong aria-label={board.labels[state.target]}>{board.icons[state.target]}</strong></div>
      <div className={styles.choices}>{state.choices.map(i => <button key={i} aria-label={board.labels[i]} disabled={blocked} onClick={() => act("choose",i)}>
        <b>{board.icons[i]}</b>{board.basket ? "🧺 " : ""}{board.labels[i]}</button>)}</div>
      <p aria-live="polite">{turnActions.some(a => a.kind === "hint") ? "Pip says: look for "+board.labels[state.target]+"." : errors ? "Check the card again. You can try another." : ""}</p>
      <button disabled={blocked} onClick={() => act("hint")}>Ask Pip</button>
      {errors >= 2 && <button disabled={blocked} onClick={() => act("guide")}>Match {board.icons[state.target]} with Pip</button>}
      <button disabled={blocked} onClick={() => act("pause")}>Pause</button></>}
    <p role="status">{message}</p>
    {blocked && message && <button onClick={() => window.location.reload()}>Reload and retry</button>}
    <p><Link href={"/account/learning-path?child="+id}>Show my grown-up</Link></p>
  </section>;
}
