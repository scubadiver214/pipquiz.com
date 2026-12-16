import Link from "next/link";
import { useState } from "react";
import { accuracy, duration, label, shift, type Report, type Stats } from "./model";
import styles from "./reports.module.css";

function count(n: number, word: string) {
  return n + " " + word + (n === 1 ? "" : "s");
}

function ratio(n: number, total: number) {
  return total === 0 ? "—" : Math.round((n / total) * 100) + "%";
}

type ReportProps = { report: Report; nori: boolean };

function Trend({ report, nori }: ReportProps) {
  const [metric, setMetric] = useState<"solved" | "active" | "hints">("solved");
  const [month, setMonth] = useState(report.to.slice(0, 7));
  const lookup = new Map(report.days.map((d) => [d.day, d]));
  const first = month + "-01";
  const next = shift(first, 32).slice(0, 7) + "-01";
  const total = Number(shift(next, -1).slice(-2));
  const dates = Array.from({ length: total }, (_, i) => shift(first, i));
  const calendar = dates.filter((day) => day >= report.from && day <= report.to);
  const values = calendar.map((day) => lookup.get(day)?.[metric] ?? (metric === "active" ? null : 0));
  const peak = Math.max(1, ...values.map((v) => v ?? 0));
  const x = (i: number) => 8 + (calendar.length < 2 ? 200 : (400 * i) / (calendar.length - 1));
  const y = (n: number) => 104 - (95 * n) / peak;
  const [inspect, setInspect] = useState("");
  const selected = lookup.get(inspect);
  const unit = { active: "Active time", solved: "Puzzles solved", hints: "Game hints" }[metric];
  const format = (v: number | null) => metric === "active" ? duration(v) : v;
  return (
    <section className={styles.panel}>
      <div className={styles.row}>
        <h2>Learning calendar</h2>
        <select
          aria-label="Trend"
          value={metric}
          onChange={(e) => setMetric(e.target.value as typeof metric)}
        >
          <option value="solved">Puzzles solved</option>
          <option value="active">Active time</option>
          <option value="hints">Game hints</option>
        </select>
      </div>
      <div className={styles.row}>
        <button
          className={styles.soft}
          aria-label="Previous month"
          disabled={first <= report.from}
          onClick={() => {
            setMonth(shift(first, -1).slice(0, 7));
            setInspect("");
          }}
        >
          ←
        </button>
        <strong>
          {new Date(first + "T00:00Z").toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </strong>
        <button
          className={styles.soft}
          aria-label="Next month"
          disabled={next > report.to}
          onClick={() => {
            setMonth(next.slice(0, 7));
            setInspect("");
          }}
        >
          →
        </button>
      </div>
      <svg
        viewBox="0 0 416 115"
        role="img"
        aria-label={
          nori ? unit + " by day. See the daily table below." :
          "Daily " +
          metric +
          ". " +
          calendar
            .map((day, i) => day + " " + format(values[i]))
            .join(", ")
        }
      >
        {[9, 56, 104].map((h) => (
          <path key={h} d={"M 8 " + h + "h400"} stroke="#dedbe9" />
        ))}
        {values.map((v, i) => {
          const prev = values[i - 1];
          return v === null ? null : (
            <g key={i}>
              {prev != null && (
                <line x1={x(i - 1)} y1={y(prev)} x2={x(i)} y2={y(v)} stroke="#6754e9" strokeWidth={3} />
              )}
              <circle cx={x(i)} cy={y(v)} r={4} fill="#4832bc">
                <title>{calendar[i] + " · " + format(v)}</title>
              </circle>
            </g>
          );
        })}
      </svg>
      <small>
        {label(calendar[0])} – {label(calendar.at(-1)!)} · Peak{" "}
        {metric === "active"
          ? duration(values.every((v) => v === null) ? null : Math.max(...values.map((v) => v ?? 0)))
          : Math.max(...values.map((v) => v ?? 0))}
      </small>
      {nori && (
        <details className={styles.daily}>
          <summary>Daily table · {unit}</summary>
          <table className={styles.sheet}>
            <caption>{count(calendar.filter(day => lookup.has(day)).length, "day")} with play · {report.zone}</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">{unit}</th>
              </tr>
            </thead>
            <tbody>
              {calendar.map((day, i) => (
                <tr key={day}>
                  <th scope="row">{label(day)}</th>
                  <td>{format(values[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {metric === "active" && <small>A dash means no time was measured.</small>}
        </details>
      )}
      <div className={styles.calendar}>
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {dates.map((day, i) => (
          <button
            key={day}
            disabled={!lookup.has(day)}
            aria-pressed={inspect === day}
            aria-label={label(day) + (lookup.has(day) ? " · recorded play" : "")}
            style={i === 0 ? { gridColumnStart: new Date(first + "T00:00Z").getUTCDay() + 1 } : undefined}
            onClick={() => setInspect(day)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {selected
          ? label(inspect) +
            " · " +
            selected.solved +
            " solved · " +
            selected.hints +
            " hints · " +
            duration(selected.active) +
            " active"
          : "Select a highlighted day for details."}
      </p>
      {report.weeks.length > 1 && (
        <details>
          <summary>Week by week</summary>
          {report.weeks.map((w) => (
            <p key={w.from}>
              <strong>
                {label(w.from)} – {label(w.to)}
              </strong>
              <br />
              {count(w.days, "learning day")} · {w.solved} solved · {count(w.hints, "hint")}
            </p>
          ))}
        </details>
      )}
    </section>
  );
}

function Details({ report, category }: { report: Report; category: string }) {
  return report.games
    .filter((g) => !category || g.skill.category === category)
    .map((g) => (
      <details key={g.id}>
        <summary>
          {g.title} · {g.stats.solved} solved
        </summary>
        <p>{g.skill.objective}</p>
        <p>
          Last played {label(g.lastPlayed)} · Latest level {g.level} · Highest played {g.highest}
        </p>
        {g.id === "pattern-lab" ? (
          <p>Only saved puzzle finishes are available for Pattern Lab.</p>
        ) : (
          <>
            <p>
              {count(g.stats.games, "session")} · {duration(g.stats.seconds)} recorded ·{" "}
              {count(g.stats.levels, "clear")} · Best {count(g.stars, "star")}
            </p>
            <p>
              Accuracy {accuracy(g.stats)} · {count(g.stats.hints, "hint")} · {g.stats.withoutHints} solved
              without game hints
            </p>
            {g.previous && (
              <p>
                Previous period · {accuracy(g.previous)} accuracy · {g.previous.withoutHints} solved without
                game hints
              </p>
            )}
          </>
        )}
      </details>
    ));
}

function meanActive(m: Stats) {
  return duration(m.active === null || !m.timedGames ? null : Math.round(m.active / m.timedGames));
}

export default function Insights({ report: r, nori }: ReportProps) {
  const [category, setCategory] = useState("");
  const m = r.stats;
  const p = r.previous;
  const categories = [...new Set(r.games.map((g) => g.skill.category))];
  const cards = [
    ["Active time", duration(m.active), p && duration(p.active)],
    ["Learning days", m.days, p?.days],
    ["Puzzles solved", m.solved, p?.solved],
    ["Accuracy", accuracy(m), p && accuracy(p)],
  ] as const;
  return (
    <>
      <p>
        {label(r.from)} – {label(r.to)} · {r.zone}
        {r.partial && " · Partial period"}
      </p>
      {!m.days ? (
        <section className={styles.panel}>
          <h2>No play recorded in this period</h2>
          <p>Try a longer date range or return after the next activity.</p>
          {nori && <Link href="/hub?choose=1">Start a game →</Link>}
        </section>
      ) : (
        <>
          <div className={styles.cards}>
            {cards.map(([name, value, previous]) => (
              <section key={name}>
                {name}
                <strong>{value}</strong>
                <small>{previous != null ? "Previous · " + previous : "No comparison yet"}</small>
              </section>
            ))}
          </div>
          <div className={styles.grid}>
            <Trend report={r} nori={nori} />
            <section className={styles.panel}>
              <h2>Skills practiced</h2>
              <p>Select a skill to see the games behind each puzzle count.</p>
              {categories.map((c) => {
                const count = r.games
                  .filter((g) => g.skill.category === c)
                  .reduce((sum, g) => sum + g.stats.solved, 0);
                return (
                  <button
                    key={c}
                    className={styles.bar}
                    aria-pressed={category === c}
                    onClick={() => setCategory(category === c ? "" : c)}
                  >
                    {c} <strong>{count}</strong>
                    <span style={{ width: ratio(count, Math.max(m.solved, 1)) }} />
                  </button>
                );
              })}
              <h3>{category || "All games"}</h3>
              <Details report={r} category={category} />
            </section>
            <section className={styles.panel}>
              <h2>Practice habits</h2>
              <p>
                {count(m.games, "game session")} · {count(m.levels, "level")} completed · Pattern Lab finishes
                · {m.patterns}
              </p>
              <p>
                {count(m.answers, "answer")} · {m.correct} correct · {count(m.hints, "game hint")} ·{" "}
                {m.withoutHints} solved without game hints
              </p>
              <p>
                {ratio(m.levels, m.games)} completed · {ratio(m.abandoned, m.games)} expired unfinished ·{" "}
                {m.correct ? (m.attemptsToSolve / m.correct).toFixed(1) : "—"} attempts per correct answer
              </p>
              <p>
                {duration(m.seconds)} recorded · {meanActive(m)} active per timed session ·{" "}
                {m.timedGames
                  ? count(m.breaks, "break") + " · " + count(m.returns, "return")
                  : "Break history unavailable"}
              </p>
              {p && (
                <p>
                  Previous period · {meanActive(p)} active per timed session · {count(p.hints, "hint")} ·{" "}
                  {p.withoutHints} solved without game hints
                </p>
              )}
              <small>
                Timing excludes hidden tabs and breaks. Active time counts up to 30 seconds after input. A
                dash means no measurement. Timing covers up to 90 days.
              </small>
            </section>
            <section className={styles.panel}>
              <h2>Help from Pip</h2>
              <p>
                {count(m.clues, "clue")} · {count(m.visuals, "visual explanation")} ·{" "}
                {count(m.assisted, "problem")} solved after help
              </p>
              <p>
                {count(m.encouragements, "encouraging message")} · {count(m.suggestions, "suggested break")}
              </p>
              {r.pipLimited && <p>Only help within each profile’s saved history is included.</p>}
              <Link href="/account#pip-history">Review Pip history →</Link>
              <h3>Achievements &amp; avatar items</h3>
              {r.rewards.length ? (
                <ul>
                  {r.rewards.map((a, i) => (
                    <li key={i}>
                      {label(a.day)} · {a.name} ({a.kind})
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No new rewards this period.</p>
              )}
            </section>
          </div>
        </>
      )}
      <section className={styles.next}>
        <h2>What to Practice Next</h2>
        <p>{r.practice}</p>
      </section>
      <small>
        Reports include account play and saved Pattern Lab finishes. Guest games and Pips Math Puzzle stay on
        the device.
      </small>
    </>
  );
}
