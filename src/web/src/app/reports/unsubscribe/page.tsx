"use client";

import { useState } from "react";
import styles from "@/features/reports/reports.module.css";

export default function Unsubscribe() {
  const [status, setStatus] = useState("ready");
  async function stop() {
    setStatus("busy");
    try {
      const response = await fetch("/api/reports/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: location.hash.slice(1) }),
      });
      setStatus(response.ok ? "done" : "error");
    } catch {
      setStatus("error");
    }
  }
  return (
    <main className={styles.lock}>
      <h1>PipQuiz weekly reports</h1>
      {status === "done" ? (
        <p role="status">Unsubscribe request processed. You can check your preferences in Account.</p>
      ) : (
        <>
          <p>Stop weekly reports for this household? Your account and progress will stay the same.</p>
          <button disabled={status === "busy"} onClick={stop}>
            Stop weekly reports
          </button>
          {status === "error" && (
            <p role="alert">Please reopen the link in your latest report and try again.</p>
          )}
        </>
      )}
    </main>
  );
}
