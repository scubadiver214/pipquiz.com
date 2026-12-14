"use client";

import { useEffect } from "react";
import { sessionChannel } from "./leaveTo";
import type { Session } from "./api";

// A session belongs to the whole browser. Discard old parent views on a role
// change, including documents restored from the browser's back/forward cache.
export default function SessionSync({ id, childMode }: Pick<Session, "id" | "childMode">) {
  useEffect(() => {
    const controller = new AbortController();
    const reload = () => window.location.reload();
    function restore(event: PageTransitionEvent) {
      if (event.persisted) reload();
    }
    async function check() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store", signal: controller.signal });
        if (response.status === 401) reload();
        if (!response.ok) return;
        const session: Session = await response.json();
        if (session.id !== id || session.childMode !== childMode) reload();
      } catch {
        // Keep the current view during a network interruption.
      }
    }

    // Server Component fetches can't pass a renewed Set-Cookie back to the browser.
    void check();
    sessionChannel?.addEventListener("message", reload);
    window.addEventListener("pageshow", restore);
    window.addEventListener("focus", check);
    return () => {
      controller.abort();
      sessionChannel?.removeEventListener("message", reload);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("focus", check);
    };
  }, [id, childMode]);
  return null;
}
