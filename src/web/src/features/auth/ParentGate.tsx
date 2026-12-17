"use client";

import { useState, type FormEvent } from "react";
import PasswordField from "./PasswordField";
import Link from "next/link";
import { AuthApiError, switchToParent } from "./api";
import { leaveTo } from "./leaveTo";
import styles from "../reports/reports.module.css";

export default function ParentGate() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");
    form.reset();
    setBusy(true);
    setError("");
    try {
      await switchToParent(password);
      leaveTo();
    } catch (e) {
      if (e instanceof AuthApiError && e.status === 401) window.location.reload();
      setError(e instanceof AuthApiError ? e.message : "Could not switch to parent. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form className={styles.lock} method="post" onSubmit={unlock}>
      <Link href="/hub">← Back to games</Link>
      <h1>Switch to parent</h1>
      <p>Enter your parent password to manage profiles, settings and reports.</p>
      <PasswordField
        label="Parent password"
        name="password"
        autoComplete="current-password"
        fullWidth
        required
        maxLength={1024}
      />
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>{busy ? "Checking…" : "Switch to parent"}</button>
      <p><Link href="/recover">Forgot your password?</Link></p>
    </form>
  );
}
