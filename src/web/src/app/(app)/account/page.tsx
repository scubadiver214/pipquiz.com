import PipPreferencesCard from "@/features/pip/PipPreferencesCard";
import PipHistoryCard from "@/features/pip/PipHistoryCard";
import Scoreboard from "@/features/progress/Scoreboard";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AccountSecurity from "@/features/auth/AccountSecurity";
import { getParent } from "@/features/auth/session";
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
  const parent = await getParent();
  if (!parent) {
    // A layout does not re-run on every navigation, so this redirect is the real guard.
    redirect("/login");
  }

  // getChildren is cached per request via React `cache`, so the (app) layout's
  // <ActiveChild /> and this call share one API read.
  const children = await getChildren();
  const initialChildren = children ?? { children: [] };

  return (
    <AccountSecurity initialParent={parent}>
      <ChildrenSection
        initialChildren={initialChildren}
        parentEmailVerified={parent.emailVerified}
      />
      <Scoreboard summary />
      <PipPreferencesCard />
      <PipHistoryCard />
    </AccountSecurity>
  );
}
