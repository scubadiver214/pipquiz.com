import Visit from "@/features/learning-path/Visit";
import LocalAttempts from "@/features/learning-path/LocalAttempts";
import Difficulty from "@/features/learning-path/Difficulty";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import ParentGate from "@/features/auth/ParentGate";
import { getSession } from "@/features/auth/session";
import { getChildren } from "@/features/children/server";
import { getPath, pathEnabled } from "@/features/learning-path/server";
import { boardFor, evidence, stops } from "@/features/learning-path/model";
import Enroll from "@/features/learning-path/Enroll";
import PathMap from "@/features/learning-path/Map";
import styles from "@/features/learning-path/path.module.css";
import { focusEnabled } from "@/features/star-watch/server";

export default async function Review({ searchParams }: { searchParams: Promise<{child?: string; history?:string}> }) {
  const parent = await getSession();
  if (!parent) redirect("/login");
  if (!parent.emailVerified || !pathEnabled(parent.id)) notFound();
  if (parent.childMode) return <ParentGate />;
  const children = (await getChildren())?.children ?? [];
  const { child: selected, history } = await searchParams;
  const child = children.find(c => c.id === selected) ?? children.find(c => c.active) ?? children[0];
  if (!child) return <section><h1>Learning Path</h1><Link href="/account#children">Add a child to begin</Link></section>;
  const path = await getPath(child.id,history);
  if (history && !path) notFound();
  const lessons = path?.lessons ?? Object.keys(stops);
  const complete = Math.floor((path?.turn ?? 0)/5);
  const finished = complete === lessons.length;
  const rows = lessons.map((id,i) => {
    const actions = path?.actions.filter(a => Math.floor(a.turn/5)===i) ?? [];
    const counts = evidence(actions);
    return {id, actions, ...counts, total:counts.independent+counts.retry+counts.supported};
  });
  const practice = [...rows].sort((a,b)=>b.supported-a.supported)[0];
  return <section className={styles.card}><h1>{child.displayName}’s learning path</h1>
    {path && !history && <Visit child={child.id} run={path.run} parent/>}
    <nav aria-label="Choose child">{children.map(c => <Link key={c.id} href={"?child="+c.id}>{c.displayName}</Link>)}</nav>
    <h2>Look twice with Pip</h2>
    {!path && <details open><summary>Why this path?</summary>
      <p>We suggest the same starter path for either choice. Practice checking the rule across matching, sorting and pattern games. Each lesson ends after five turns, with help whenever needed.</p>
      <p>Five lessons · about 3–5 minutes each, at your family’s pace.</p>
      <Link href="/how-it-works?chapter=4">Preview a sample report</Link></details>}
    <PathMap lessons={lessons} turn={path?.turn ?? 0}/>
    {path && <><p>{path.goal==="suggest" ? "Suggested goal" : "Family goal"}: look carefully before choosing. {complete} of {lessons.length} lessons complete.
      {!finished && " "+stops[lessons[complete]]+": "+path.turn%5+" of 5 turns done."}</p>
      <p>Last synced action: {new Date(path.actions.at(-1)?.at ?? path.enrolledAt).toLocaleString("en-US",{timeZone:"UTC"})} UTC</p>
      {rows.map(row=><details key={row.id}><summary>{stops[row.id]} · {row.total}/5</summary>
        <p>{!row.actions.length ? "Not started." : row.independent+" first try without help · "+row.retry+" unassisted retries · "+row.supported+" with support."}</p>
        {row.id==="new-set" && ["sorting","patterns"].map((mode,i)=>{
          const group=evidence(row.actions.filter(a=>a.turn%5%2===i));
          return <p key={mode}>{mode}: {group.independent} independent · {group.retry} retried · {group.supported} supported</p>;
        })}
        <ol>{row.actions.map(a=><li key={a.actionId}>Turn {a.turn%5+1}: {a.kind==="choose" ? a.resolved ? "matched "+boardFor(row.id,a.turn).labels[a.target] : "chose "+boardFor(row.id,a.turn).labels[a.choice!] + " for "+boardFor(row.id,a.turn).labels[a.target] : a.kind} · {new Date(a.at).toISOString().slice(0,16).replace("T"," ")} UTC</li>)}</ol>
      </details>)}
      {finished && <p>{child.displayName} finished {stops[rows[0].id]} with {rows[0].independent} of five first choices correct without help.
        {rows.length>1 && " On "+stops[rows.at(-1)!.id]+", "+rows.at(-1)!.independent+" of five were independent."}</p>}
      <p><b>Next up:</b> {finished ? practice.supported ? "Try "+stops[practice.id]+" together. Pip helped on "+practice.supported+" of its five turns." : "Try fresh examples to use the same strategy again." : "Continue "+stops[lessons[complete]]+" to practice checking the rule."}</p>
      <p>Try together: put two socks on the table. Ask “What did you check to see if they match?”</p></>}
    {path && complete+1<lessons.length && <Difficulty child={child.id} path={path}/>}
    <LocalAttempts key={child.id} child={child.id}/>
    {focusEnabled && child.ageBand==="sprout" && <p><Link href={"/account/focus?child="+child.id}>Optional Star Watch check-in</Link> Unlike practice, an interrupted check-in cannot resume. You can also do it later.</p>}
    {history ? <Link href={"?child="+child.id}>Return to current path</Link> : finished && path ? <><Enroll id={child.id} name={child.displayName} enrolled repeat={practice.id} from={path.run}/>
      <Enroll id={child.id} name={child.displayName} enrolled repeat="all" from={path.run}/><Link href="/account">Finish for now</Link></>
    : <Enroll id={child.id} name={child.displayName} enrolled={!!path} />}
    {!!path?.history.length && <details><summary>Completed journeys</summary><ul>{path.history.map(h=><li key={h.id}><Link href={"?child="+child.id+"&history="+h.id}>{h.finished.slice(0,10)}</Link> · {h.lessons.map(id=>stops[id]).join(", ")} · {h.turns} turns</li>)}</ul></details>}
    <p><Link href="/account/reports#preferences">Weekly email preferences</Link></p>
  </section>;
}
