"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./staff-queue.module.css";

type Folder = "inbox" | "unread" | "needs" | "archive";
type Row = {
  id: string; subject: string; reference: number; status: string; type: string; topic: string;
  preview: string; activity: string; resolved: string | null; cursor: string; unread: boolean;
  pinned: boolean; fromName: string; contactEmail?: string | null;
};
type Message = { seq: number; staff: boolean; kind: string; body: string; at: string; name: string };
type Detail = {
  thread: Row & { version: number; seen: number; assignee: string | null };
  history: Message[];
  notes?: { body: string; at: string }[];
  mail?: { id: string; state: string; attempts: number }[];
  review?: { id: string; body: string; sender: string; staffSender: boolean }[];
};

const folders: { id: Folder; label: string }[] = [
  { id: "inbox", label: "Inbox" },
  { id: "unread", label: "Unread" },
  { id: "needs", label: "Needs reply" },
  { id: "archive", label: "Archive" },
];
const statusLabel: Record<string, string> = {
  awaiting_support: "Needs reply",
  in_progress: "In progress",
  awaiting_parent: "Waiting on parent",
  resolved: "Archived",
};
const types: Record<string, string> = {
  question: "Question", ticket: "Ticket", bug: "Bug", feature: "Feature", other: "Other",
};

function when(value: string) {
  const delta = Date.now() - new Date(value).getTime();
  const minutes = Math.round(delta / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes + "m";
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + "h";
  const days = Math.round(hours / 24);
  if (days < 7) return days + "d";
  return new Date(value).toLocaleDateString();
}
function initials(name: string) {
  const parts = (name || "Visitor").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "V") + (parts[1]?.[0] ?? "")).toUpperCase();
}
function senderName(row: { fromName?: string | null; contactEmail?: string | null }) {
  return row.fromName || row.contactEmail || "Visitor";
}
async function get<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(response.status === 404 ? "Conversation not found." : "Could not load support. Please try again.");
  return response.json();
}

export default function StaffQueue({ account, selected }: { account: string; selected?: string }) {
  const router = useRouter();
  const api = "/api/admin/support";
  const draftKey = "pq-support:" + account + ":staff:" + (selected ?? "none");
  const [folder, setFolder] = useState<Folder>("inbox");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<{ active: number; archive: number } | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [pages, setPages] = useState(1);
  const [historyPages, setHistoryPages] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const sending = useRef(false);
  const lastRequest = useRef<{ signature: string; version: number; key: string } | null>(null);

  const listQuery = useMemo(() => {
    const params = new URLSearchParams({ tab: folder === "archive" ? "archive" : "active" });
    if (query.trim()) params.set("q", query.trim());
    if (folder === "unread") params.set("unread", "true");
    if (folder === "needs") params.set("status", "awaiting_support");
    return params;
  }, [folder, query]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
        setBody(saved && saved.until > Date.now() ? saved.body : "");
      } catch { setBody(""); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey]);
  useEffect(() => {
    try { sessionStorage.setItem(draftKey, JSON.stringify({ body, until: Date.now() + 86400000 })); } catch { /* Storage may be disabled. */ }
  }, [draftKey, body]);
  useEffect(() => {
    const tick = () => { if (!document.hidden) setRefresh(value => value + 1); };
    const timer = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick); };
  }, []);

  useEffect(() => {
    let current = true;
    async function load() {
      const params = new URLSearchParams(listQuery);
      let list: Row[] = [];
      for (let page = 0; page < pages; page++) {
        const part = await get<Row[]>(api + "/conversations?" + params);
        list = list.concat(part);
        if (part.length < 50) break;
        const last = part[49];
        params.set("before", last.cursor);
        params.set("last", last.id);
        params.set("beforePinned", String(last.pinned));
      }
      const badges = await get<{ active: number; archive: number }>(api + "/unread-count");
      if (current) { setRows(list); setCounts(badges); }
    }
    load().catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [api, listQuery, pages, refresh]);

  useEffect(() => {
    if (!selected) return;
    let current = true;
    async function load() {
      const url = api + "/conversations/" + selected + "?newest=true";
      const data = await get<Detail>(url);
      while (data.history.length % 100 === 0 && data.history.length > 0 && data.history.length < historyPages * 100) {
        const oldest = data.history.at(-1)!;
        const part = await get<Detail>(url + "&beforeSeq=" + oldest.seq);
        data.history.push(...part.history);
        if (part.history.length < 100) break;
      }
      if (current) setDetail(data);
    }
    load().catch(err => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [api, selected, historyPages, refresh]);

  useEffect(() => {
    if (!detail || !selected || detail.thread.id !== selected || detail.history.length === 0) return;
    const seq = Math.max(...detail.history.map(message => message.seq));
    if (seq <= detail.thread.seen) return;
    fetch(api + "/conversations/" + selected + "/read", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ seq }),
    }).then(response => { if (response.ok) { window.dispatchEvent(new Event("support-read")); setRefresh(value => value + 1); } }).catch(() => {});
  }, [detail, api, selected]);

  const open = useCallback((id: string) => router.push("/admin/support?thread=" + id), [router]);

  async function send(action: string, extra: Record<string, unknown> = {}) {
    if (!selected || sending.current) return;
    sending.current = true; setBusy(true); setPending(action); setError(""); setNotice("");
    const slot = draftKey + ":retry";
    try {
      const payload = { action, version: detail?.thread.id === selected ? detail.thread.version : 0, ...extra };
      const signature = JSON.stringify({ action, ...extra });
      let retry = lastRequest.current;
      try { retry = JSON.parse(sessionStorage.getItem(slot) ?? "null") ?? retry; } catch { /* Memory still supports safe retry. */ }
      if (!retry || retry.signature !== signature) retry = { signature, version: payload.version, key: crypto.randomUUID() };
      lastRequest.current = retry;
      try { sessionStorage.setItem(slot, JSON.stringify(retry)); } catch { /* Ignore quota errors. */ }
      const response = await fetch(api + "/conversations/" + selected, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, version: retry.version, key: retry.key }),
      });
      if (!response.ok) {
        if (response.status === 409) { lastRequest.current = null; try { sessionStorage.removeItem(slot); } catch { /* Ignore. */ } setRefresh(value => value + 1); }
        throw new Error(response.status === 409 ? "Conversation changed. Review the latest history before trying again." : response.status === 429 ? "Too many requests. Wait a moment and retry." : "Could not save. Your draft is still here.");
      }
      lastRequest.current = null;
      try { sessionStorage.removeItem(slot); } catch { /* Ignore. */ }
      if (action === "reply" || action === "finish") { setBody(""); try { sessionStorage.removeItem(draftKey); } catch { /* Ignore. */ } }
      if (action === "note") setNote("");
      setNotice(action === "finish" || action === "resolve" ? "Archived. This conversation moved to Archive." : action === "pin" ? "Pinned to the top of the inbox." : action === "unpin" ? "Unpinned." : "Saved");
      if (action === "resolve" || action === "finish") setFolder("archive");
      setRefresh(value => value + 1);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save. Try again."); }
    finally { sending.current = false; setBusy(false); setPending(""); }
  }

  const thread = detail && detail.thread.id === selected ? detail.thread : undefined;
  const openDetail = thread && detail ? detail : null;

  return (
    <section className={styles.page} data-open={selected ? "true" : "false"}>
      <div className={styles.header}>
        <div>
          <h1>Support queue</h1>
          <p>Open a conversation, read the thread, reply, then archive it when the question is done.</p>
        </div>
        <p>{counts ? `${counts.active} unread in Inbox · ${counts.archive} unread in Archive` : "Loading counts…"}</p>
      </div>
      {error && <p className={styles.alert} role="alert">{error} <button className={styles.ghost} onClick={() => { setError(""); setRefresh(value => value + 1); }}>Refresh</button></p>}
      {notice && <p className={styles.status} role="status">{notice}</p>}
      <div className={styles.toolbar}>
        <div className={styles.tabs} aria-label="Support folders">
          {folders.map(item => (
            <button key={item.id} aria-pressed={folder === item.id} onClick={() => { setFolder(item.id); setPages(1); }}>
              {item.label}{item.id === "unread" && counts ? ` (${counts.active})` : ""}{item.id === "archive" && counts?.archive ? ` (${counts.archive})` : ""}
            </button>
          ))}
        </div>
        <label className={styles.search}>Search
          <input value={query} onChange={event => { setQuery(event.target.value); setPages(1); }} placeholder="Name, email, subject, or PQ number" />
        </label>
      </div>
      {selected && <button className={`${styles.ghost} ${styles.back}`} onClick={() => router.push("/admin/support")}>Back to inbox</button>}
      <div className={styles.shell}>
        <div className={styles.list} aria-label="Conversations">
          {rows.map(row => (
            <a key={row.id} className={styles.row} href={"/admin/support?thread=" + row.id} aria-current={selected === row.id ? "true" : undefined} data-unread={row.unread ? "true" : "false"} onClick={event => { event.preventDefault(); setHistoryPages(1); open(row.id); }}>
              <span className={styles.avatar} aria-hidden="true">{initials(senderName(row))}</span>
              <span className={styles.meta}>
                <span className={styles.name}>{senderName(row)}{row.unread ? " · Unread" : ""}{row.pinned ? " · Pinned" : ""}</span>
                {row.contactEmail && <span className={styles.email}>{row.contactEmail}</span>}
                <span className={styles.subject}>{row.subject}</span>
                <span className={styles.preview}>PQ-{row.reference} · {row.preview}</span>
              </span>
              <span className={styles.side}>
                <span className={styles.when}>{when(row.resolved ?? row.activity)}</span>
                {row.unread && <span className={styles.dot} aria-hidden="true" />}
                <span className={styles.badge}>{statusLabel[row.status] ?? row.status}</span>
              </span>
            </a>
          ))}
          {rows.length >= pages * 50 && <button className={styles.ghost} onClick={() => setPages(value => value + 1)}>Load more conversations</button>}
          {!rows.length && counts && <p className={styles.empty}>{folder === "archive" ? "No archived conversations." : folder === "unread" ? "No unread conversations." : folder === "needs" ? "Nothing is waiting on a reply." : "No open conversations. Parent messages from Contact appear here."}</p>}
        </div>
        <article className={styles.thread}>
          {!selected && <p className={styles.placeholder}>Choose a conversation to read the thread and reply.</p>}
          {selected && !thread && !error && <p className={styles.placeholder} role="status">Loading conversation…</p>}
          {thread && openDetail && <>
            <header className={styles.threadHead}>
              <div>
                <h2>{thread.subject}</h2>
                <p className={styles.email}>{senderName(thread)}{thread.contactEmail ? " · " + thread.contactEmail : ""} · PQ-{thread.reference} · {types[thread.type] ?? thread.type} · {statusLabel[thread.status] ?? thread.status}</p>
              </div>
              <div className={styles.actions}>
                {!thread.resolved && <button className={styles.pin} disabled={busy} onClick={() => send(thread.pinned ? "unpin" : "pin")}>{thread.pinned ? "Unpin" : "Pin to top"}</button>}
                {!thread.resolved && <button className={styles.danger} disabled={busy} onClick={() => send("resolve")}>Archive</button>}
              </div>
            </header>
            <div className={styles.composer}>
              <label>{thread.resolved ? "Reopen and reply" : "Reply"}
                <textarea maxLength={2000} value={body} onChange={event => setBody(event.target.value)} />
              </label>
              <div className={styles.composerRow}>
                <button className={styles.primary} disabled={busy || !body.trim()} onClick={() => send("reply", { body })}>{pending === "reply" ? "Saving…" : thread.resolved ? "Reopen and reply" : "Send reply"}</button>
                {!thread.resolved && <button className={styles.ghost} disabled={busy || !body.trim()} onClick={() => send("finish", { body })}>Send and resolve</button>}
              </div>
            </div>
            <div className={styles.history}>
              {openDetail.history.map(message => (
                <div key={message.seq} data-seq={message.seq} id={"msg-" + message.seq} className={styles.message} data-staff={message.staff ? "true" : "false"}>
                  {message.kind === "event"
                    ? <p className={styles.event}>{message.body} · {new Date(message.at).toLocaleString()}</p>
                    : <><header><strong>{message.name}</strong><span>{new Date(message.at).toLocaleString()}</span></header><p>{message.body}</p></>}
                </div>
              ))}
              {openDetail.history.length > 0 && Math.min(...openDetail.history.map(message => message.seq)) > 1 && openDetail.history.length >= historyPages * 100 && (
                <button className={styles.ghost} onClick={() => setHistoryPages(value => value + 1)}>Load older messages</button>
              )}
            </div>
            <div className={styles.tools}>
              <details>
                <summary>Staff tools</summary>
                {!thread.resolved && <button className={styles.ghost} disabled={busy} onClick={() => send("investigate")}>Start investigation</button>}
                <button className={styles.ghost} disabled={busy} onClick={() => send("assign", { assignee: thread.assignee === account ? null : account })}>{thread.assignee === account ? "Release assignment" : "Assign to me"}</button>
                <label>Reclassify
                  <select value={thread.type} disabled={busy} onChange={event => send("classify", { type: event.target.value })}>
                    {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <h3>Internal notes</h3>
                {openDetail.notes?.map((item, index) => <p key={index}>{new Date(item.at).toLocaleString()} · {item.body}</p>)}
                <label>Private note<textarea maxLength={2000} value={note} onChange={event => setNote(event.target.value)} /></label>
                <button className={styles.ghost} disabled={busy || !note.trim()} onClick={() => send("note", { body: note })}>Save private note</button>
                <h3>Mailbox replies awaiting review</h3>
                {openDetail.review?.length ? openDetail.review.map(item => (
                  <div key={item.id}>
                    <p>{item.sender}: {item.body}</p>
                    <button className={styles.ghost} disabled={busy} onClick={() => send("approve", { review: item.id })}>Publish as {item.staffSender ? "support" : "parent"} reply</button>
                    <button className={styles.ghost} disabled={busy} onClick={() => send("dismiss", { review: item.id })}>Dismiss</button>
                  </div>
                )) : <p>No mailbox replies waiting.</p>}
                <h3>Email delivery</h3>
                {openDetail.mail?.map(item => (
                  <p key={item.id}>{item.state} · {item.attempts} attempts {["failed", "unknown"].includes(item.state) && <button className={styles.ghost} onClick={() => { if (item.state !== "unknown" || window.confirm("Delivery was uncertain. Have you confirmed that the original email was not delivered?")) send("retry", { delivery: item.id }); }}>Retry notification</button>}</p>
                ))}
              </details>
            </div>
          </>}
        </article>
      </div>
    </section>
  );
}
