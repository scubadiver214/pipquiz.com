"use client";
import { useState } from "react";
import Image from "next/image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Child } from "../children/api";
import { pipApi, type Transcript, type Conversation, type Assistance, preferences } from "./pipApi";
import { triggerLabel, localRange, localTime, helpSessionLabel } from "./history";
import { pipEvents, PipHistoryDeleted } from "./events";
import ChildPanel from "./ChildPanel";
import styles from "../progress/progress.module.css";

function Messages({ child, conversation }: { child: Child; conversation: string }) {
  const { data, error } = useQuery({
    queryKey: ["pip", "history", child.id, "detail", conversation],
    queryFn: () => pipApi<Transcript>(child.id, "conversations/" + conversation),
    staleTime: 0,
    gcTime: 0,
  });
  if (!data) return <p>{error?.message ?? "Loading…"}</p>;
  return (
    <ol className={styles.transcript}>
      {data.messages.map((m) => (
        <li key={m.id} className={m.sender === "pip" ? styles.pip : undefined}>
          {m.sender === "pip" ? (
            <Image src="/brand/pip-mascot.svg" width={32} height={32} alt="Pip" />
          ) : (
            <strong>{child.displayName}</strong>
          )}{" "}
          {m.body}
        </li>
      ))}
    </ol>
  );
}
function HelpHistory({
  rows,
  remove,
  deleting,
}: {
  rows: Assistance[];
  remove: (session: Assistance) => void;
  deleting: boolean;
}) {
  if (!rows.length) return null;
  const sessions = new Map<string, Assistance[]>();
  for (const row of rows) {
    const items = sessions.get(row.sessionId) ?? [];
    items.push(row);
    sessions.set(row.sessionId, items);
  }
  return (
    <>
      <h3>Help during play</h3>
      {Array.from(sessions, ([sessionId, items]) => {
        const first = items[0];
        return (
          <details key={sessionId}>
            <summary>{helpSessionLabel(first)}</summary>
            <ul>
              {items.map((item) => (
                <li key={item.itemId + item.kind}>
                  {item.kind === "visual" ? "Demonstration" : "Clue"}
                  {item.offeredAt && " · offered"}
                  {item.declinedAt && " · declined"}
                  {item.acceptedAt && (item.offeredAt ? " · accepted" : " · requested")}
                  {item.solvedAt && " · solved afterward"}
                </li>
              ))}
            </ul>
            <button disabled={deleting} onClick={() => remove(first)}>
              Delete session help
            </button>
          </details>
        );
      })}
    </>
  );
}

function History({ child }: { child: Child }) {
  const id = child.id,
    client = useQueryClient();
  const [first, setFirst] = useState(""),
    [last, setLast] = useState("");
  const [opened, setOpened] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [deleting, setDeleting] = useState(false);
  const prefs = useQuery(preferences(id));
  const range = first && last ? "?" + localRange(first, last) : "";
  const list = useQuery({
    queryKey: ["pip", "history", id, "list", range],
    queryFn: () =>
      pipApi<{ conversations: Conversation[]; assistance: Assistance[] }>(id, "conversations" + range),
    retry: false,
    staleTime: 0,
  });
  async function remove(
    target: { kind: "chat"; id: string } | { kind: "session"; row: Assistance } | { kind: "all" },
  ) {
    const question =
      target.kind === "session"
        ? `Delete all saved help for ${child.displayName} in this session?\n${helpSessionLabel(target.row)}\nGame progress and stars will stay.`
        : `Delete ${target.kind === "chat" ? "this conversation" : "all conversations and saved help"} for ${child.displayName}?`;
    if (deleting || !window.confirm(question)) return;
    try {
      setDeleting(true);
      setProblem("");
      if (target.kind === "session") {
        await pipApi(id, "assistance/" + target.row.sessionId, "DELETE");
      } else {
        const conversation = target.kind === "chat" ? target.id : undefined;
        await pipApi(id, "conversations" + (conversation ? "/" + conversation : ""), "DELETE");
        pipEvents.dispatchEvent(new PipHistoryDeleted(id, conversation));
        setOpened(null);
        client.removeQueries({ queryKey: ["pip", "history", id, "detail"] });
      }
      const queryKey = ["pip", "history", id, "list"];
      client.removeQueries({ queryKey, type: "inactive" });
      await Promise.all([
        client.invalidateQueries({ queryKey }),
        target.kind !== "chat" && client.invalidateQueries({ queryKey: preferences(id).queryKey }),
      ]);
    } catch {
      setProblem("Could not delete. Try again.");
    } finally {
      setDeleting(false);
    }
  }
  return (
    <>
      {prefs.data?.persistHistory === false && <p>New chats and help will not be saved.</p>}
      <div className={styles.parts}>
        <label>
          From <input type="date" value={first} onChange={(e) => setFirst(e.target.value)} />
        </label>
        <label>
          To <input type="date" value={last} onChange={(e) => setLast(e.target.value)} />
        </label>
      </div>
      {(problem || list.error) && <p role="alert">{problem || list.error?.message}</p>}
      {list.data?.conversations.length === 0 && <p>No saved conversations in this period.</p>}
      {list.data?.conversations.map((c) => (
        <details
          key={c.id}
          open={opened === c.id}
          onToggle={(e) => {
            if (e.currentTarget.open) setOpened(c.id);
            else setOpened((prev) => (prev === c.id ? null : prev));
          }}
        >
          <summary>
            {localTime(c.startedAt)} · {triggerLabel(c.trigger)}
          </summary>
          {opened === c.id && <Messages child={child} conversation={c.id} />}
          <button disabled={deleting} onClick={() => void remove({ kind: "chat", id: c.id })}>
            Delete conversation
          </button>
        </details>
      ))}
      {list.data?.assistance && (
        <HelpHistory
          rows={list.data.assistance}
          deleting={deleting}
          remove={(row) => void remove({ kind: "session", row })}
        />
      )}
      <button disabled={deleting} onClick={() => void remove({ kind: "all" })}>
        Clear all conversations and saved help
      </button>
    </>
  );
}
export default function PipHistoryCard() {
  return <ChildPanel title="Pip history">{(child) => <History child={child} />}</ChildPanel>;
}
