"use client";

import { useState } from "react";
import { label, shift } from "../reports/model";
import { analyze, compare, completed, daysApart, seriesFor, summary, type Comparison, type Run } from "./history";
import { difference, extreme, percent, pool, rate, reasons, type Period } from "./scoring";
import styles from "./report.module.css";

const periods = { whole: "Whole round", first: "First 45 seconds", last: "Last 45 seconds" } as const;
const measures = { stars: "Stars caught", moons: "Moons tapped" } as const;

function values(run: Run, period: Period) {
  return completed(run) ? pool([run.counts], period) : null;
}

function count(n: number, total: number) {
  return n + "/" + total + " (" + percent(n, total) + ")";
}

function range(group: Run[]) {
  return group.length === 1 ? label(group[0].day) :
    label(group[0].day) + " – " + label(group[group.length - 1].day);
}

function setupLabel(run: Run) {
  return Object.values(run.setup).join(" · ") + " · Form " + run.form;
}

function inclusion(run: Run, groups: Comparison | null) {
  if (!completed(run)) return reasons[run.excluded] + " · excluded";
  if (groups?.start.includes(run)) return "Included · starting period";
  if (groups?.end.includes(run)) return "Included · latest period";
  return "Completed · history";
}

function ComparisonTable({ groups, name, period }: { groups: Comparison; name: string; period: Period }) {
  const { start, end, checkInput } = compare(groups, period);
  const pooled = groups.start.length === 3;
  const rows = [
    { heading: pooled ? "First 3" : "First", dates: range(groups.start), result: start },
    { heading: pooled ? "Latest 3" : "Latest", dates: range(groups.end), result: end },
  ];
  return (
    <section className={styles.comparison} aria-live="polite">
      <h3>{pooled ? "Three-round comparison" : "Since the first check-in"}</h3>
      <p>{summary(name, groups, period)}</p>
      <div className={styles.reportContent} role="region" aria-label="Comparison counts">
        <table>
          <caption>{periods[period]} · {pooled ? "3 rounds per period" : "1 round per date"}</caption>
          <thead><tr>
            <th scope="col">Period</th>
            <th scope="col">{measures.stars}</th>
            <th scope="col">{measures.moons}</th>
          </tr></thead>
          <tbody>
            {rows.map(({ heading, dates, result }) => (
              <tr key={heading}>
                <th scope="row">{heading}<small>{dates}</small></th>
                <td>{count(result.stars, result.outOf)}</td>
                <td>{count(result.moons, result.outOf)}</td>
              </tr>
            ))}
            {!checkInput && <tr>
              <th scope="row">Difference</th>
              <td>{difference(end.stars - start.stars, end.outOf)}</td>
              <td>{difference(end.moons - start.moons, end.outOf)}</td>
            </tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type ChartProps = {
  runs: Run[];
  period: Period;
  groups: Comparison | null;
  baseline?: Run;
  latest?: Run;
};

function Chart({ runs, period, groups, baseline, latest }: ChartProps) {
  const [selected, select] = useState<string>();
  const active = runs.find(run => run.id === selected) ?? runs[runs.length - 1];
  if (!active) return <p>No check-ins in this date range.</p>;
  const detail = values(active, period);
  const span = daysApart(runs[0].day, runs[runs.length - 1].day);
  const x = (day: string) => span ? 100 * daysApart(runs[0].day, day) / span : 50;
  const points = runs.map(run => {
    const result = values(run, period);
    return {
      run, x: x(run.day),
      y: result && { stars: 100 - rate(result.stars, result.outOf), moons: 100 - rate(result.moons, result.outOf) },
    };
  });
  // Keep the complete date range visible on a phone. The date picker below
  // gives small or coincident points an equivalent full-size touch target.
  return (
    <>
      <div className={styles.legend}>
        <span><i className={styles.stars} />Stars caught · More stars ↑</span>
        <span><i className={styles.moons} />Moons tapped · Fewer moon taps ↓</span>
      </div>
      <div className={styles.reportContent} role="group" aria-label="Check-ins by date">
        <div className={styles.frame}>
          <div className={styles.plot}>
            {groups?.start.length === 3 && [groups.start, groups.end].map(group => {
              const left = Math.max(0, x(group[0].day)), right = Math.min(100, x(group[2].day));
              return left <= right && <span key={group[0].day} className={styles.band}
                style={{ left: left + "%", width: right - left + "%" }} />;
            })}
            {[100, 75, 50, 25, 0].map(tick => (
              <div key={tick} className={styles.line} style={{ top: (100 - tick) + "%" }}>
                <span>{tick}%</span>
              </div>
            ))}
            <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
              {points.map(({ run, x, y }, index) => {
                const prev = points[index - 1];
                if (!prev?.y || !y || daysApart(prev.run.day, run.day) > 7) return null;
                return <g key={run.id}>
                  <line x1={prev.x} y1={prev.y.stars} x2={x} y2={y.stars}
                    vectorEffect="non-scaling-stroke" stroke="var(--star)" strokeWidth="3" />
                  <line x1={prev.x} y1={prev.y.moons} x2={x} y2={y.moons}
                    vectorEffect="non-scaling-stroke" stroke="var(--moon)" strokeWidth="3" strokeDasharray="7 5" />
                </g>;
              })}
            </svg>
            {points.map(({ run, x, y }, index) => {
              const spacing = Math.min(x - (points[index - 1]?.x ?? -100), (points[index + 1]?.x ?? 200) - x);
              const point = values(run, period);
              const tag = run === baseline ? "Start" : run === latest ? "Latest" : !point ? "Gap" : "";
              const description = point
                ? count(point.stars, point.outOf) + " stars, " + count(point.moons, point.outOf) + " moons"
                : inclusion(run, groups);
              return (
                <button key={run.id} className={styles.point} style={{ left: x + "%", maxWidth: spacing + "%" }}
                  data-label={tag} data-overlap={y?.stars === y?.moons}
                  aria-pressed={active === run} onClick={() => select(run.id)}
                  aria-label={label(run.day) + " " + tag + " · " + description}>
                  {y && <>
                    <i className={styles.stars} style={{ top: y.stars + "%" }} />
                    <i className={styles.moons} style={{ top: y.moons + "%" }} />
                  </>}
                  <span>{label(run.day).split(",")[0]}<b>{tag}</b></span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <label className={styles.date}>
        Check-in date
        <select value={active.id} onChange={event => select(event.target.value)}>
          {runs.map(run => <option key={run.id} value={run.id}>{label(run.day)}</option>)}
        </select>
      </label>
      <div className={styles.detail} aria-live="polite">
        <strong>{label(active.day)} · {inclusion(active, groups)}</strong>
        {detail && <div>{count(detail.stars, detail.outOf)} stars caught · {count(detail.moons, detail.outOf)} moons tapped</div>}
        <small>{setupLabel(active)}</small>
      </div>
    </>
  );
}

function HistoryTable({ runs, groups, period }: ChartProps) {
  return (
    <details className={styles.history}>
      <summary>View accessible data table</summary>
      <div className={styles.reportContent} role="region" aria-label="Check-in history">
        <table>
          <caption>Independent check-ins · {periods[period]}</caption>
          <thead><tr>
            {["Date", "Stars caught", "Moons tapped", "Status", "Setup"].map(h => <th scope="col" key={h}>{h}</th>)}
          </tr></thead>
          <tbody>
            {runs.map(run => {
              const row = values(run, period);
              return (
                <tr key={run.id}>
                  <th scope="row">{label(run.day)}</th>
                  <td>{row ? count(row.stars, row.outOf) : "—"}</td>
                  <td>{row ? count(row.moons, row.outOf) : "—"}</td>
                  <td>{inclusion(run, groups)}</td>
                  <td><details><summary>Setup</summary>{setupLabel(run)}</details></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

type ReportProps = { child: string; name: string; runs: readonly Run[]; today: string };

export default function Report({ child, name, runs, today }: ReportProps) {
  const sections = seriesFor(runs, child);
  const current = sections.pop();
  return (
    <>
      {sections.length > 0 && <p>The setup changed. Each setup needs its own starting score so check-ins stay comparable.</p>}
      <SeriesReport key={current?.[0].id ?? child} name={name} series={current ?? []} today={today} />
      {sections.map(series => (
        <details className={styles.history} key={series[0].id}>
          <summary>Earlier setup · {range(series)}</summary>
          <SeriesReport name={name} series={series} today={today} />
        </details>
      ))}
    </>
  );
}

function SeriesReport({ name, series, today }: { name: string; series: Run[]; today: string }) {
  const [period, setPeriod] = useState<Period>("whole");
  const [pooled, setPooled] = useState(false);
  const [recent, setRecent] = useState(false);
  const { baseline, latest, valid, stale, single, grouped } = analyze(series, today);
  const groups = pooled && grouped ? grouped : single;
  const runs = recent ? series.filter(run => run.day >= shift(today, -34)) : series;
  const interrupted = series.filter(run => "excluded" in run && run.excluded !== "help").length;
  const props = { runs, groups, period, baseline, latest };

  return (
    <section className={styles.report} aria-label="Star Watch results">
      <h2>Independent check-ins</h2>
      <p>{valid.length} completed · {interrupted} interrupted · {series.length - valid.length - interrupted} otherwise excluded</p>
      <div className={styles.controls}>
        <div role="group" aria-label="Round section">
          {(["whole", "first", "last"] as const).map(key => (
            <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{periods[key]}</button>
          ))}
        </div>
        <label><input type="checkbox" checked={recent} onChange={event => setRecent(event.target.checked)} /> Plot last 35 days only</label>
      </div>
      <div className={styles.scores}>
        {[baseline, latest !== baseline ? latest : undefined].map(run => {
          if (!run) return null;
          const result = pool([run.counts], period);
          return (
            <div key={run.id}>
              <h3>{run === baseline ? "My starting score" : "Latest check-in"}</h3>
              <small>{label(run.day)} · {periods[period]}</small>
              <strong>{count(result.stars, result.outOf)} stars caught</strong>
              <strong>{count(result.moons, result.outOf)} moons tapped</strong>
            </div>
          );
        })}
      </div>
      {grouped && <div className={styles.controls}>
        <div role="group" aria-label="Comparison">
          <button aria-pressed={!pooled} onClick={() => setPooled(false)}>Since the first check-in</button>
          <button aria-pressed={pooled} onClick={() => setPooled(true)}>Three-round comparison</button>
        </div>
      </div>}
      {groups ? <ComparisonTable name={name} period={period} groups={groups} /> :
        <p role="status">{!baseline ? "The first independent, completed round will set the starting score."
          : stale ? "The last completed round is outside the recent window. History is still available."
          : extreme(baseline.counts) ? "Check the controls and instructions together before the next round."
          : "Starting score saved. After the next check-in, you can compare the two dates."}</p>}
      <p>Each point is one round. Select a date to see its counts and setup. Gaps mark missed or excluded rounds.</p>
      <Chart {...props} />
      <HistoryTable {...props} />
      <p>Results can vary from round to round. Try the next check-in under similar conditions.
        These counts describe Star Watch only. They cannot tell us how long {name} can focus elsewhere or what caused a change.</p>
    </section>
  );
}
