"use client";

import { useState } from "react";
import PencilKid, { starter } from "../avatar/PencilKid";
import { selectChild, type Child } from "../children/api";
import { leaveTo } from "../auth/leaveTo";
import { analyze, completed, seriesFor } from "./history";
import { suggest } from "./catalog";
import Report from "./Report";
import type { FamilyReport } from "./server";
import styles from "./site.module.css";

type Profile = { child: Child; report: FamilyReport | null };
type Props = { family: Profile[]; selected?: Profile; added: boolean };

function status(report: FamilyReport | null) {
  if (!report) return "Unavailable";
  if (!report.collecting) return "History only";
  if (report.off) return "Off";
  if (report.today < report.due) return "Next on " + report.due;
  return report.runs.some(completed) ? "Check-in available" : "First check-in";
}

export default function FocusFamily({ family, selected, added }: Props) {
  return <div className={styles.page}>
    <a href="/account#children">← Account</a>
    <h1>Focus &amp; Growth</h1>
    <p>Adults only · Fictional profiles aged 7–8</p>
    <nav className={styles.row} aria-label="Choose a profile">
      {family.map(({ child, report }) =>
        <a key={child.id} href={"/account/focus?child=" + child.id}
          aria-current={child.id === selected?.child.id ? "page" : undefined}>
          {child.displayName} <small> · {status(report)}</small>
        </a>)}
      <a href="/account#children">+ Add a profile</a>
    </nav>
    {!selected ? <p>Add a profile in Account to try Pip’s Star Watch.</p> :
      !selected.report ? <p role="alert">Couldn’t load Star Watch. <a href="/account/focus">Try again</a></p> :
        <ProfilePanel child={selected.child} report={selected.report} added={added} />}
  </div>;
}

function ProfilePanel({ child, report, added }: { child: Child; report: FamilyReport; added: boolean }) {
  const { id, displayName: name } = child;
  const { allowed, off, collecting, today, due, runs } = report;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [setup, setSetup] = useState(!allowed && !off);
  const [confirmed, setConfirmed] = useState(false);
  const [device, setDevice] = useState(report.device ?? "Computer");
  const { baseline, latest, stale } = analyze(seriesFor(runs, id).at(-1) ?? [], today);
  const pick = latest && !stale ? suggest(latest.counts, baseline?.counts) : null;
  const available = today >= due;

  async function act(action: "start" | "allow" | "off" | "delete" | "game") {
    if (busy) return;
    if (action === "delete" && !window.confirm("Permanently delete all Star Watch history and settings for " + name + "?")) return;
    setBusy(true);
    setError(false);
    try {
      if (action === "delete" || action === "off" || action === "allow" || (action === "start" && setup)) {
        const response = await fetch("/api/star-watch/" + id, action === "delete" ? { method: "DELETE" } : {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ allow: action !== "off", pilotConfirmed: confirmed, device,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
        });
        if (!response.ok) throw new Error();
      }
      if (action === "start" || action === "game") {
        await selectChild(id);
        leaveTo(action === "game" && pick ? `/play/${pick.game.id}` : "/star-watch");
      } else window.location.replace("/account/focus?child=" + id);
    } catch {
      setBusy(false);
      setError(true);
    }
  }

  return <>
    <section className={styles.card}>
      <div className={styles.row}>
        <PencilKid look={report.avatar ?? starter} size={86} />
        <div><strong>Pip’s Star Watch · 90 seconds</strong>
          <h2>{added && !runs.length && !off ? name + "’s profile is ready!" : name + "’s check-ins"}</h2>
        </div>
      </div>
      <p>Compare stars caught and moons tapped in each half of {name}’s game.</p>
      {child.ageBand === "scout" ? <p>Star Watch is for ages 7–8. You can still review or delete earlier check-ins.</p> :
        !collecting ? <p>Check-ins are paused. You can still review, download or delete history.</p> : <>
        {!available && !off && <p>Next check-in available on {due} ({report.zone}).</p>}
        {setup && <>
          <p>We save dates, setup, counts or interruptions locally. You can delete them below.</p>
          <label>Device for this check-in <select value={device} onChange={e => setDevice(e.target.value)}>
            {["Computer","Tablet","Phone"].map(d => <option key={d}>{d}</option>)}
          </select></label>
          <label className={styles.confirm}><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
            Allow Star Watch for {name}, a fictional profile aged 7–8.</label>
        </>}
        {off && !setup && <p>Star Watch is off for {name}.</p>}

        <div className={styles.row}>
          {(setup || allowed) && available && <button className={styles.primary}
            disabled={busy || (setup && !confirmed)} onClick={() => act("start")}>
            Start {name}’s {latest ? "" : "first "}check-in</button>}
          {setup && <button disabled={busy || !confirmed} onClick={() => act("allow")}>Allow for later</button>}
          {!setup && <button disabled={busy} onClick={() => setSetup(true)}>{off ? "Set up again" : "Change device"}</button>}
          <a href="/account#children">Do this later</a>
          <a href="/hub">Browse games</a>
        </div>
        {(setup || allowed) && available && <p>Pass the device to {name}. You can explain the controls before practice.
          Let {name} choose when to tap. Only the player can start the timed round.</p>}
        {setup && <p>For other ages, choose a regular game. This pilot only supports ages 7–8.</p>}
      </>}
      {error && <p role="alert">Couldn’t finish that request. Refresh to check the profile and try again.</p>}
    </section>
    {!!runs.length && <section className={styles.card}>
      <Report child={id} name={name} runs={runs} today={today} />
      {pick && <><h3>Try {pick.game.title}</h3><p>{pick.reason}</p>
        <button disabled={busy} onClick={() => act("game")}>Play {pick.game.title} as {name}</button></>}
    </section>}
    <div className={styles.row}>
      {!off && collecting && <button disabled={busy} onClick={() => act("off")}>Turn off Star Watch for {name}</button>}
      {!!runs.length && <a download="star-watch.json" href={"data:application/json," +
        encodeURIComponent(JSON.stringify(runs, null, 2))}>Download history</a>}
      {(report.zone || runs.length > 0) &&
        <button disabled={busy} onClick={() => act("delete")}>Delete Star Watch data</button>}
    </div>
  </>;
}
