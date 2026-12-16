import styles from "@/features/auth/account.module.css";
import { isNori } from "@/server/design";
import { notFound, redirect } from "next/navigation";
import ParentGate from "@/features/auth/ParentGate";
import { getSession } from "@/features/auth/session";
import { getChildren } from "@/features/children/server";
import FocusFamily from "@/features/star-watch/FocusFamily";
import { focusEnabled, getReport } from "@/features/star-watch/server";

export const metadata = { title: "Focus & Growth · PipQuiz" };

export default async function FocusPage({ searchParams }: {
  searchParams: Promise<{ child?: string; new?: string }>;
}) {
  if (!focusEnabled) notFound();
  const parent = await getSession();
  if (!parent) redirect("/login");
  if (parent.childMode) return <ParentGate />;
  if (!parent.emailVerified) redirect("/account");

  const query = await searchParams;
  const profiles = (await getChildren())?.children ?? [];
  const family = await Promise.all(profiles.map(async child => ({ child, report: await getReport(child.id) })));
  const selected = family.find(item => item.child.id === query.child) ?? family[0];
  const content = <FocusFamily key={selected?.child.id} family={family} selected={selected}
    added={query.new === "1" && query.child === selected?.child.id} />;
  return await isNori() ? <div className={styles.focus}>{content}</div> : content;
}
