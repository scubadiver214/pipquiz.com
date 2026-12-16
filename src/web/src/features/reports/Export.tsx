"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { lanes, pivot, toCsv, type PivotBy } from "./exportView";
import { accuracy, request, shift, type Summary } from "./model";
import styles from "./reports.module.css";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Export() {
  const [data, setData] = useState<Summary>();
  const [{ child, period }, setFilters] = useState({ child: "", period: "30" });
  const [by, setBy] = useState<PivotBy>("game");
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");

  function changeFilter(key: "child" | "period", value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPending(true);
    setError("");
  }

  const query = new URLSearchParams({
    period,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (child) query.set("child", child);
  const path = "summary?" + query.toString();
  useEffect(() => {
    const abort = new AbortController();
    request(path, undefined, abort.signal)
      .then((res) => res.json())
      .then((result: Summary) => {
        if (!abort.signal.aborted) setData(result);
      })
      .catch((e) => {
        if (abort.signal.aborted) return;
        if (e.message === "locked") window.location.reload();
        else setError("Could not load this report.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setPending(false);
      });
    return () => abort.abort();
  }, [path]);

  const report = pending || error ? undefined : data?.report;
  const rows = report ? lanes(report) : [];
  const peak = Math.max(1, ...rows.flatMap((row) => row.cells.map((item) => item.solved)));
  const bars = report ? [...report.games].sort((a, b) => b.stats.solved - a.stats.solved) : [];
  const barPeak = Math.max(1, ...bars.map((game) => game.stats.solved));
  const table = report ? pivot(report, by) : [];

  return (
    <div className={styles.page}>
      <div className={styles.row}>
        <Link href="/account/reports">← Parent Dashboard</Link>
        <Link href="/account">Account</Link>
      </div>
      <h1>Progress charts</h1>
      <p>
        See when practice happened, compare games, and download the counts. Questions, answers, and Pip chats are not
        included.
      </p>
      {data && (
        <div className={styles.filters}>
          <label>
            Profile
            <select value={child} onChange={(e) => changeFilter("child", e.target.value)}>
              <option value="">Whole household</option>
              {data.children.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Period
            <select value={period} onChange={(e) => changeFilter("period", e.target.value)}>
              {[7, 30, 90].map((n) => (
                <option value={n} key={n}>
                  Last {n} days
                </option>
              ))}
              <option value="all">All time</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!report}
            onClick={() =>
              report &&
              download(
                "pipquiz-progress-" + (report.from || shift(data.today, -29)) + ".csv",
                toCsv(report),
              )
            }
          >
            Download CSV
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {pending && (
        <div role="status" className={styles.loading}>
          Loading progress…
        </div>
      )}
      {report && (
        <>
          <p>{report.practice}</p>
          <section className={styles.panel} aria-labelledby="compare">
            <h2 id="compare">Puzzles solved</h2>
            {bars.length === 0 ? (
              <p>No finished practice in this period.</p>
            ) : (
              <ul className={styles.bars}>
                {bars.map((game) => (
                  <li key={game.id}>
                    <span>{game.title}</span>
                    <span className={styles.track}>
                      <span style={{ width: (100 * game.stats.solved) / barPeak + "%" }} />
                    </span>
                    <strong>{game.stats.solved}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={styles.panel} aria-labelledby="when">
            <h2 id="when">When they practiced</h2>
            <p>Each block is a day with play. A darker block means more puzzles solved. A range longer than three weeks is shown by week.</p>
            {rows.length === 0 ? (
              <p>Nothing was recorded in this period.</p>
            ) : (
              <div className={styles.practiceDays}>
                {rows.map(row => (
                  <section key={row.id}>
                    <h3>{row.title}</h3>
                    <ul>
                      {row.cells.map(item => (
                        <li key={item.key}>
                          <span className={styles.block} aria-hidden="true"
                            style={{ opacity: item.solved === 0 ? 0.15 : 0.35 + (0.65 * item.solved) / peak }} />
                          <small>{item.label}</small>
                          <strong>{item.solved} solved</strong>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </section>
          <section className={styles.panel} aria-labelledby="break">
            <div className={styles.row}>
              <h2 id="break">Break it down</h2>
              <label>
                Rows
                <select aria-label="Group the table by" value={by} onChange={(e) => setBy(e.target.value as PivotBy)}>
                  <option value="game">Game</option>
                  <option value="skill">Skill</option>
                  <option value="week">Week</option>
                </select>
              </label>
            </div>
            {by === "skill" && <p>A day with two games counts inside each game. The skill row does not add those days together.</p>}
            <div className={styles.breakdown}>
              <table className={styles.sheet} aria-labelledby="break">
                <thead>
                  <tr>
                    <th scope="col">{by === "week" ? "Week" : by === "skill" ? "Skill" : "Game"}</th>
                    <th scope="col">Solved</th>
                    <th scope="col">Answers</th>
                    <th scope="col">Accuracy</th>
                    <th scope="col">Hints</th>
                    <th scope="col">Days</th>
                  </tr>
                </thead>
                <tbody>
                  {table.length === 0 ? (
                    <tr>
                      <td colSpan={6}>No rows for this view.</td>
                    </tr>
                  ) : (
                    table.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        <td><span aria-hidden="true" className={styles.mobileLabel}>Solved</span>{row.solved}</td>
                        <td><span aria-hidden="true" className={styles.mobileLabel}>Answers</span>{row.answers ?? "—"}</td>
                        <td><span aria-hidden="true" className={styles.mobileLabel}>Accuracy</span>{row.accuracy === null ? "—" : row.accuracy + "%"}</td>
                        <td><span aria-hidden="true" className={styles.mobileLabel}>Hints</span>{row.hints}</td>
                        <td><span aria-hidden="true" className={styles.mobileLabel}>Days</span>{row.days ?? "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {report.stats.accuracy !== null && <p>Overall accuracy in this view’s source period: {accuracy(report.stats)}.</p>}
          </section>
        </>
      )}
      {!pending && !error && data && !report && (
        <p>
          Add a child in <Link href="/account">Account</Link> to start tracking progress.
        </p>
      )}
    </div>
  );
}
