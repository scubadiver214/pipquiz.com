"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { request, shift, type Summary } from "./model";
import Insights from "./Insights";
import Settings from "./Settings";
import styles from "./reports.module.css";

export default function Dashboard() {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useCallback(() => setKey(""), []);
  useEffect(() => {
    if (!key) return;
    const timer = setTimeout(lock, 10 * 60 * 1000);
    window.addEventListener("pagehide", lock);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", lock);
    };
  }, [key, lock]);
  async function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    event.currentTarget.reset();
    setBusy(true);
    setError("");
    try {
      const response = await request("unlock", "", { password });
      setKey((await response.json()).key);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "locked"
          ? "Check your parent password and try again."
          : "Could not open your reports. Please try again in a minute.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (key) return <Unlocked access={key} lock={lock} />;
  return (
    <form className={styles.lock} onSubmit={open}>
      <Link href="/account">← Account</Link>
      <h1>Parent Dashboard</h1>
      <p>Enter your password to see progress and manage weekly emails. This view locks after ten minutes.</p>
      <label>
        Parent password
        <input name="password" required type="password" autoComplete="current-password" />
      </label>
      <button disabled={busy}>{busy ? "Checking…" : "View reports"}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function initialFilter() {
  const url = new URL(location.href);
  const end = url.searchParams.get("end") ?? "";
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(end) && Number.isFinite(Date.parse(end));
  return {
    child: url.searchParams.get("child") ?? (url.searchParams.has("selected") ? "selected" : ""),
    period: valid ? "custom" : "7",
    from: valid ? shift(end, -6) : "",
    to: valid ? end : "",
  };
}

function Unlocked({ access, lock }: { access: string; lock: () => void }) {
  const [data, setData] = useState<Summary>();
  const [filter, setFilter] = useState(initialFilter);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const query = new URLSearchParams({
    period: filter.period,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (filter.child === "selected") query.set("selected", "true");
  else if (filter.child) query.set("child", filter.child);
  if (filter.period === "custom") {
    query.set("from", filter.from);
    query.set("to", filter.to);
  }
  const path = "summary?" + query.toString();
  useEffect(() => {
    const abort = new AbortController();
    request(path, access, undefined, abort.signal)
      .then((res) => res.json())
      .then((result: Summary) => {
        if (!abort.signal.aborted) {
          setData(result);
          setPending(false);
        }
      })
      .catch((e) => {
        if (abort.signal.aborted) return;
        if (e.message === "locked") lock();
        else setError("Could not load this report. Check your dates or choose a different profile.");
        setPending(false);
      });
    return () => abort.abort();
  }, [path, access, lock, revision]);
  const ready = !!data;
  useEffect(() => {
    if (ready && location.hash === "#preferences") document.getElementById("preferences")?.scrollIntoView();
  }, [ready]); // Only jump when the initial report opens.
  function refresh(next = filter) {
    setError("");
    setPending(true);
    setRevision((n) => n + 1);
    setFilter(next);
  }
  return (
    <div className={styles.page}>
      <div className={styles.row}>
        <Link href="/account">← Account</Link>
        <button className={styles.soft} onClick={lock}>
          Lock reports
        </button>
      </div>
      <div className={styles.row}>
        <h1>Parent Dashboard</h1>
        <a href="#preferences">Weekly email settings ↓</a>
      </div>
      {data && (
        <div className={styles.filters}>
          <label>
            Profile
            <select value={filter.child} onChange={(e) => refresh({ ...filter, child: e.target.value })}>
              <option value="">Whole household</option>
              {data.settings.children.length > 0 && <option value="selected">Weekly report profiles</option>}
              {data.children.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Period
            <select
              value={filter.period}
              onChange={(e) =>
                refresh({
                  ...filter,
                  period: e.target.value,
                  from: filter.from || shift(data.today, -6),
                  to: filter.to || data.today,
                })
              }
            >
              <option value="1">Today</option>
              {[7, 30, 90].map((n) => (
                <option value={n} key={n}>
                  Last {n} days
                </option>
              ))}
              <option value="all">All time</option>
              <option value="custom">Custom dates</option>
            </select>
          </label>
          {filter.period === "custom" && (
            <>
              <label>
                From
                <input
                  type="date"
                  min="2000-01-01"
                  max={filter.to}
                  value={filter.from}
                  onChange={(e) => refresh({ ...filter, from: e.target.value })}
                />
              </label>
              <label>
                Through
                <input
                  type="date"
                  min={filter.from}
                  max={data.today}
                  value={filter.to}
                  onChange={(e) => refresh({ ...filter, to: e.target.value })}
                />
              </label>
            </>
          )}
        </div>
      )}
      {error && (
        <div role="alert">
          {error}{" "}
          <button onClick={() => refresh({ child: "", period: "7", from: "", to: "" })}>Reset filters</button>
        </div>
      )}
      {pending && (
        <div role="status" className={styles.loading}>
          Loading progress…
        </div>
      )}
      {!pending &&
        !error &&
        data &&
        (data.report ? (
          <Insights report={data.report} />
        ) : (
          <p>
            Add a child in <Link href="/account">Account</Link> to start tracking progress.
          </p>
        ))}
      {data && <Settings access={access} data={data} lock={lock} onSave={() => refresh()} />}
    </div>
  );
}
