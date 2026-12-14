import type { Assistance, Trigger } from "./pipApi";
const names = {
  return: "Daily check-in",
  manual: "A chat with Pip",
  idle: "A chat with Pip",
  recommendation: "Game recommendation",
  celebrate: "A celebration",
  milestone: "A milestone",
};
export function triggerLabel(trigger: Trigger) {
  return names[trigger];
}
export function localTime(instant: string) {
  const date = new Date(instant),
    hour = date.getHours();
  return (
    date.toLocaleDateString() + " · " + (hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening")
  );
}
export function helpSessionLabel(row: Pick<Assistance, "title" | "level" | "createdAt">) {
  const date = new Date(row.createdAt);
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${date.toLocaleDateString()} · ${time} · ${row.title} · Level ${row.level}`;
}
export function localRange(first: string, last: string) {
  const from = new Date(first + "T00:00:00"),
    to = new Date(last + "T00:00:00");
  to.setDate(to.getDate() + 1);
  return new URLSearchParams({ from: from.toISOString(), to: to.toISOString() }).toString();
}
