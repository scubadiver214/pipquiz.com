import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getSession } from "@/features/auth/session";
import ActiveChild from "@/features/children/ActiveChild";
import { PipDock } from "@/features/pip/PipProvider";

// This layout can persist across navigations. Account and reports also check the
// current session before rendering parent data.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const parent = await getSession();
  if (!parent) {
    redirect("/login");
  }

  return (
    <Shell signedIn emailVerified={parent.emailVerified} headerSlot={<ActiveChild />}>
      <PipDock />
      {children}
    </Shell>
  );
}
