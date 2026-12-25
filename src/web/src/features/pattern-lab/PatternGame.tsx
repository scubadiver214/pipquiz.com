"use client";

import { useEffect, useState } from "react";
import { blank, readBook, type Book, type Preferences, type Save } from "./book";
import Lab from "./Lab";
import styles from "./lab.module.css";

type Player = Preferences & { id: string; ageBand: import("../children/validation").AgeBand };
type Storage = {
  initial: Book;
  persist: (book: Book) => void;
  retry?: () => void;
};
const guestKey = "pipquiz.pattern-lab.v1.guest";
const conflict = "The player or saved game changed. Reload to get the latest puzzle.";
const unavailable = "Saving is unavailable. You can play until you leave this page.";

function guest(notice: (message: string) => void): Storage {
  let initial = blank();
  try {
    const raw = localStorage.getItem(guestKey);
    if (raw) {
      try {
        initial = readBook(JSON.parse(raw));
      } catch {
        notice("This save couldn’t be opened. You can start fresh.");
      }
    }
  } catch {
    notice(unavailable);
  }
  return {
    initial,
    persist(book) {
      try {
        localStorage.setItem(guestKey, JSON.stringify(book));
        notice("");
      } catch {
        notice(unavailable);
      }
    },
  };
}

type Queue = { revision: number; pending: Save[] };

// The tab keeps only unacknowledged writes. A reload can race a keepalive PUT,
// so the API treats an identical replay of the previous revision as successful.
function restore(key: string): Queue | null {
  try {
    const item = sessionStorage.getItem(key);
    if (!item || item.length > 65536) return null;
    const data = JSON.parse(item);
    if (
      Number.isSafeInteger(data?.revision) &&
      data.revision >= 0 &&
      Array.isArray(data.pending) &&
      data.pending.every((s: Save) => s?.version === 1)
    )
      return data;
  } catch {
    /* Storage is optional for signed-in players. */
  }
  return null;
}

async function profile(
  childId: string,
  notice: (message: string) => void,
  signal: AbortSignal,
): Promise<Storage> {
  const url = "/api/pattern-lab/" + encodeURIComponent(childId);
  const key = "pipquiz.pattern-lab.pending." + childId;
  const queue = restore(key) ?? { revision: 0, pending: [] };
  const { pending } = queue;
  let running = false;
  let stale = false;
  function remember() {
    if (signal.aborted) return;
    try {
      if (pending.length) sessionStorage.setItem(key, JSON.stringify(queue));
      else sessionStorage.removeItem(key);
    } catch {
      /* Normal writes can still reach the server. */
    }
  }

  async function flush() {
    if (running || stale) return;
    running = true;
    try {
      while (pending.length && !signal.aborted) {
        const result = await fetch(url, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          keepalive: true,
          body: JSON.stringify({ childId, revision: queue.revision, save: pending[0] }),
        });
        if ([400, 401, 403, 409, 413].includes(result.status)) {
          stale = true;
          pending.length = 0;
          remember();
          notice(conflict);
          return;
        }
        if (!result.ok || (await result.json()).revision !== queue.revision + 1) throw Error("Save failed");
        queue.revision++;
        pending.shift();
        remember();
      }
      notice("");
    } catch {
      notice("Progress hasn’t saved. Check your connection and retry before leaving.");
    } finally {
      running = false;
    }
  }

  // Every write checks the selected child and household, including restored writes.
  if (pending.length) {
    await flush();
    if (pending.length || stale) throw Error("Could not restore pending moves");
  }
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw Error("Profile unavailable");
  const data = await response.json();
  if (!Number.isSafeInteger(data.revision) || data.revision < 0) throw Error("Invalid revision");
  queue.revision = data.revision;
  return {
    initial: readBook(data),
    persist(book) {
      if (stale) return;
      // Preserve the in-flight write and every finish. Later positions replace
      // any unsent intermediate state for the same board.
      const last = pending.at(-1)?.active;
      if (
        pending.length > 1 &&
        last &&
        last.seed === book.save.active?.seed &&
        last.tier === book.save.active?.tier
      )
        pending.pop();
      pending.push(book.save);
      remember();
      void flush();
    },
    retry: flush,
  };
}

export default function PatternGame({ player, signedIn, motionEnabled }: { player: Player | null; signedIn: boolean; motionEnabled?: boolean }) {
  const [store, setStore] = useState<Storage>();
  const [message, notice] = useState("");
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const id = player?.id;
  useEffect(() => {
    const controller = new AbortController();
    async function open() {
      try {
        const storage = id ? await profile(id, notice, controller.signal) : guest(notice);
        if (!controller.signal.aborted) setStore(storage);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    void open();
    return () => controller.abort();
  }, [id, attempt]);
  if (!store)
    return (
      <main className={styles.lab}>
        {error ? (
          <div className={styles.main}>
            <section className={styles.card}>
              <h1>Let’s try again</h1>
              <p role="alert">Your player’s puzzle couldn’t be opened.</p>
              <button
                onClick={() => {
                  notice("");
                  setError(false);
                  retry(attempt + 1);
                }}
              >
                Retry
              </button>
              <a href="/hub?choose=1">Choose a player</a>
            </section>
          </div>
        ) : (
          <p role="status">Opening Pattern Lab…</p>
        )}
      </main>
    );
  return (
    <Lab
      {...store}
      player={player}
      signedIn={signedIn}
      motionEnabled={motionEnabled}
      status={message}
      retry={message === conflict ? () => window.location.reload() : store.retry}
    />
  );
}
