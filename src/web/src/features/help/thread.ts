import { isTopic, type Topic } from "./topics";

export type Thread = { open: boolean; topics: Topic[] };
const key = "pipquiz.help.v1";
const limit = 20;

export function append(thread: Thread, topic: Topic): Thread {
  return { open: true, topics: [...thread.topics, topic].slice(-limit) };
}

// Keep only the current visitor's navigation choices in this tab. No draft,
// typed question, page URL, child name or account details go into storage.
export function restore(scope: string): Thread {
  if (typeof window === "undefined") return { open: false, topics: [] };
  try {
    const item = sessionStorage.getItem(key);
    if (item && item.length < 2048) {
      const saved = JSON.parse(item);
      if (saved?.scope === scope && Array.isArray(saved.topics))
        return { open: saved.open === true, topics: saved.topics.filter(isTopic).slice(-limit) };
    }
  } catch {
    // Storage may be disabled or contain an obsolete format.
  }
  return { open: false, topics: [] };
}

export function remember(scope: string, thread: Thread) {
  try {
    if (!thread.open && !thread.topics.length) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify({ scope, ...thread }));
  } catch {
    // The in-memory chat is still usable when storage is blocked.
  }
}
