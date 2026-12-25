import Enroll from "@/features/learning-path/Enroll";
import { getPath, pathEnabled, pilotFamily } from "@/features/learning-path/server";
import { focusEnabled, collecting, focusSummary } from "@/features/star-watch/server";
import Link from "next/link";
import styles from "@/features/reports/reports.module.css";
import PipPreferencesCard from "@/features/pip/PipPreferencesCard";
import PipHistoryCard from "@/features/pip/PipHistoryCard";
import Scoreboard from "@/features/progress/Scoreboard";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ParentGate from "@/features/auth/ParentGate";
import AccountRow from "@/features/auth/AccountRow";
import AccountSecurity from "@/features/auth/AccountSecurity";
import { getSession } from "@/features/auth/session";
import ChildrenSection from "@/features/children/ChildrenSection";
import { getChildren } from "@/features/children/server";

export const metadata: Metadata = {
  title: "Account · PipQuiz",
};

export default async function AccountPage() {
  const parent = await getSession();
  if (!parent) {
    // A layout does not re-run on every navigation, so this redirect is the real guard.
    redirect("/login");
  }

  if (parent.childMode) return <ParentGate />;

  // getChildren is cached per request via React `cache`, so the (app) layout's
  // <ActiveChild /> and this call share one API read.
  const children = await getChildren();
  const initialChildren = children ?? { children: [] };

  const canEnroll = parent.emailVerified && pathEnabled(parent.id);
  const paths = canEnroll ? await Promise.all(initialChildren.children.map(c=>getPath(c.id))) : [];
  const focus = focusEnabled && parent.emailVerified
    ? Object.fromEntries(await Promise.all(initialChildren.children.map(async child =>
        [child.id, await focusSummary(child.id)] as const)))
    : undefined;

  return (
    <AccountSecurity initialParent={parent} progress={
      <AccountRow title="Progress and Pip">
        {parent.emailVerified && (
          <section className={styles.entry}>
            <h2>Parent Dashboard</h2>
            {pathEnabled(parent.id) && <Link href="/account/learning-path">Learning Path →</Link>}
            <p>Explore progress by game, see how Pip helped and plan what to practice next.</p>
            <Link href="/account/reports">View progress →</Link>
            <Link href="/account/reports/export">Charts and download →</Link>
            <Link href="/account/reports#preferences">Notifications &amp; Progress Reports</Link>
          </section>
        )}
        {parent.canReviewSupport && <section className={styles.entry}><h2>Parent support</h2><Link href="/admin/support">Open staff support queue →</Link></section>}
        {parent.canReviewHints && <section className={styles.entry}>
          <h2>Administration</h2>
          <Link href="/admin/hint-feedback">Review hint feedback →</Link>
        </section>}
        <Scoreboard summary />
        <div id="pip-settings"><PipPreferencesCard /></div>
        <div id="pip-history"><PipHistoryCard /></div>
      </AccountRow>
    }>
      <Link href="/how-it-works">How it works</Link>
      {canEnroll && !paths.some(Boolean) && <section><h2>Set up your first learning path</h2><ol>
        <li><Link href="#children">Add a profile</Link>{initialChildren.children.length > 0 && " ✓"}</li>
        <li><Link href="/account/learning-path">Choose a path</Link></li>
        <li><Link href="/account/learning-path">Start a lesson</Link></li></ol></section>}
      {paths.map((path, index) => {
        if (!path || path.turn >= path.lessons.length * 5) return null;
        const child = initialChildren.children[index];
        return <section key={child.id}>
          <h2>{child.displayName}’s saved path</h2>
          <p>Lesson {Math.floor(path.turn / 5) + 1} of {path.lessons.length} · {path.turn % 5} of 5 turns done</p>
          <Enroll id={child.id} name={child.displayName} enrolled />
        </section>;
      })}
      <ChildrenSection pilot={parent.emailVerified && pilotFamily(parent.id)}
        initialChildren={initialChildren}
        focus={focus}
        invite={collecting}
        parentEmailVerified={parent.emailVerified}
      />
    </AccountSecurity>
  );
}
