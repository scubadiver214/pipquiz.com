import { isNori } from "@/server/design";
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

/**
 * The account page. Composes AccountSecurity (slice 03) with ChildrenSection (slice 04);
 * the children section is passed as a prop so AccountSecurity can render it in the one
 * place the plan picks: after the verify-email notice, before the Session card.
 */
export default async function AccountPage() {
  const parent = await getSession();
  if (!parent) {
    // A layout does not re-run on every navigation, so this redirect is the real guard.
    redirect("/login");
  }

  if (parent.childMode) return <ParentGate />;

  // getChildren is cached per request via React `cache`, so the (app) layout's
  // <ActiveChild /> and this call share one API read.
  const nori = await isNori();
  const children = await getChildren();
  const initialChildren = children ?? { children: [] };

  const focus = focusEnabled && parent.emailVerified
    ? Object.fromEntries(await Promise.all(initialChildren.children.map(async child =>
        [child.id, await focusSummary(child.id)] as const)))
    : undefined;

  return (
    <AccountSecurity initialParent={parent} nori={nori}>
      <ChildrenSection
        initialChildren={initialChildren}
        nori={nori}
        focus={focus}
        invite={collecting}
        parentEmailVerified={parent.emailVerified}
      />
      <AccountRow title="Progress and Pip">
        {parent.emailVerified && (
          <section className={styles.entry}>
            <h2>Parent Dashboard</h2>
            <p>Explore progress by game, see how Pip helped and plan what to practice next.</p>
            <Link href="/account/reports">View progress →</Link>
            <Link href="/account/reports/export">Charts and download →</Link>
            <Link href="/account/reports#preferences">Notifications &amp; Progress Reports</Link>
          </section>
        )}
        <Scoreboard summary />
        <div id="pip-settings"><PipPreferencesCard /></div>
        <div id="pip-history"><PipHistoryCard /></div>
      </AccountRow>
    </AccountSecurity>
  );
}
